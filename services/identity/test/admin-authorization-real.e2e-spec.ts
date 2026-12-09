import { createTestStepUpAuthorization } from './helpers/step-up-test-fixture.js';

import { StepUpOperation } from '../src/generated/prisma/enums.js';

import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';

import { Test } from '@nestjs/testing';

import request from 'supertest';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module.js';

import { configureApplication } from '../src/config/app.configuration.js';

import {
  RoleCode,
  SessionStatus,
  SessionRevocationReason,
  SecurityAuditAction,
  SecurityAuditOutcome,
  SecurityAuditActorType,
} from '../src/generated/prisma/enums.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { SessionService } from '../src/modules/session/services/session.service.js';

import { AccessTokenService } from '../src/modules/token/services/access-token.service.js';

import { IDENTITY_PERMISSION } from '../src/modules/authorization/constants/permission.constants.js';

import { seedAuthorization } from '../prisma/seed/authorization.seed.js';

import { enableTestAdministrativePermissions } from './helpers/admin-permission-test-fixture.js';

import {
  createAuthenticatedTestUser,
  type AuthenticatedTestUser,
} from './helpers/admin-auth-test-fixture.js';

describe('Real administrative authorization E2E', () => {
  let app: INestApplication;

  let prisma: PrismaService;

  let sessions: SessionService;

  let tokens: AccessTokenService;

  let restorePermissions: (() => Promise<void>) | undefined;

  const createdUserIds = new Set<string>();

  const auditEndpoint = '/api/v1/admin/security-audit';

  function assertTestEnvironment(): void {
    if (
      process.env.NODE_ENV !== 'test' ||
      !process.env.DATABASE_URL ||
      !process.env.REDIS_URL ||
      process.env.OUTBOX_WORKER_ENABLED !== 'false'
    ) {
      throw new Error('Isolated E2E configuration required');
    }

    const databaseUrl = new URL(process.env.DATABASE_URL);

    const redisUrl = new URL(process.env.REDIS_URL);

    const localHosts = ['localhost', '127.0.0.1', '[::1]'];

    if (
      !['postgres:', 'postgresql:'].includes(databaseUrl.protocol) ||
      !localHosts.includes(databaseUrl.hostname) ||
      databaseUrl.pathname !== '/identity_test_db' ||
      redisUrl.protocol !== 'redis:' ||
      !localHosts.includes(redisUrl.hostname) ||
      redisUrl.pathname !== '/1'
    ) {
      throw new Error('Unsafe E2E configuration');
    }
  }

  async function createUser(
    ...roles: RoleCode[]
  ): Promise<AuthenticatedTestUser> {
    const user = await createAuthenticatedTestUser(
      prisma,

      sessions,

      tokens,

      roles,
    );

    createdUserIds.add(user.userId);

    return user;
  }

  function authorization(user: AuthenticatedTestUser): string {
    return `Bearer ${user.accessToken}`;
  }

  async function stepUpAuthorization(
    actor: AuthenticatedTestUser,
    endpoint: string,
    operation: StepUpOperation,
  ): Promise<string> {
    const match = /^\/api\/v1\/admin\/users\/([^/]+)\/roles\/([^/]+)$/.exec(
      endpoint,
    );

    if (!match) {
      throw new Error('Invalid role mutation endpoint');
    }

    const targetUserId = match[1];
    const roleCode = match[2] as RoleCode;

    if (!targetUserId || !Object.values(RoleCode).includes(roleCode)) {
      throw new Error('Invalid role mutation target');
    }

    const result = await createTestStepUpAuthorization(
      prisma,
      {
        actor: {
          userId: actor.userId,
          sessionId: actor.sessionId,
        },
        targetUserId,
        roleCode,
      },
      operation,
    );

    return result.authorization;
  }

  function roleEndpoint(
    userId: string,

    role?: RoleCode,
  ): string {
    const base = `/api/v1/admin/users/${userId}/roles`;

    return role ? `${base}/${role}` : base;
  }

  async function hasRole(
    userId: string,

    roleCode: RoleCode,
  ): Promise<boolean> {
    return (
      (await prisma.userRole.count({
        where: {
          userId,

          role: {
            code: roleCode,
          },
        },
      })) === 1
    );
  }

  async function cleanupUsers(): Promise<void> {
    const ids = [...createdUserIds];

    if (!prisma || ids.length === 0) {
      return;
    }

    await prisma.$transaction([
      prisma.stepUpChallenge.deleteMany({
        where: {
          OR: [{ actorUserId: { in: ids } }, { targetUserId: { in: ids } }],
        },
      }),

      prisma.securityAuditEvent.deleteMany({
        where: {
          OR: [
            {
              actorUserId: {
                in: ids,
              },
            },
            {
              targetUserId: {
                in: ids,
              },
            },
          ],
        },
      }),

      prisma.user.deleteMany({
        where: {
          id: {
            in: ids,
          },
        },
      }),
    ]);

    createdUserIds.clear();
  }

  beforeAll(async () => {
    assertTestEnvironment();

    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = module.createNestApplication();

    configureApplication(app);

    await app.init();

    prisma = app.get(PrismaService);

    sessions = app.get(SessionService);

    tokens = app.get(AccessTokenService);

    await seedAuthorization(prisma);

    restorePermissions = await enableTestAdministrativePermissions(prisma);
  });

  afterEach(async () => {
    await cleanupUsers();
  });

  afterAll(async () => {
    try {
      await cleanupUsers();
    } finally {
      try {
        await restorePermissions?.();
      } finally {
        await app?.close();
      }
    }
  });

  describe('Authorization seed safety', () => {
    it('preserves delegated permissions and explicit removals during reseeding', async () => {
      assertTestEnvironment();

      const role = await prisma.role.findUniqueOrThrow({
        where: { code: RoleCode.ADMIN },
        select: { id: true },
      });

      const delegated = await prisma.permission.findUniqueOrThrow({
        where: {
          code: IDENTITY_PERMISSION.CURRICULUM_PUBLISH,
        },
        select: { id: true },
      });

      const defaultPermission = await prisma.permission.findUniqueOrThrow({
        where: {
          code: IDENTITY_PERMISSION.CURRICULUM_READ,
        },
        select: { id: true },
      });

      const delegatedMapping = {
        roleId: role.id,
        permissionId: delegated.id,
      };

      const defaultMapping = {
        roleId: role.id,
        permissionId: defaultPermission.id,
      };

      const added = await prisma.rolePermission.createMany({
        data: [delegatedMapping],
        skipDuplicates: true,
      });

      let removedCount = 0;

      try {
        const removed = await prisma.rolePermission.deleteMany({
          where: defaultMapping,
        });

        removedCount = removed.count;

        const before = await prisma.rolePermission.findMany({
          where: { roleId: role.id },
          select: { permissionId: true },
          orderBy: { permissionId: 'asc' },
        });

        await seedAuthorization(prisma);

        const after = await prisma.rolePermission.findMany({
          where: { roleId: role.id },
          select: { permissionId: true },
          orderBy: { permissionId: 'asc' },
        });

        expect(after).toEqual(before);

        expect(after).toContainEqual({
          permissionId: delegated.id,
        });

        expect(after).not.toContainEqual({
          permissionId: defaultPermission.id,
        });
      } finally {
        if (added.count === 1) {
          await prisma.rolePermission.deleteMany({
            where: delegatedMapping,
          });
        }

        if (removedCount === 1) {
          await prisma.rolePermission.createMany({
            data: [defaultMapping],
            skipDuplicates: true,
          });
        }
      }
    });
  });

  describe('Authentication', () => {
    it('rejects missing JWT', async () => {
      await request(app.getHttpServer())
        .get(roleEndpoint(randomUUID()))
        .expect(401);
    });

    it('rejects invalid JWT', async () => {
      await request(app.getHttpServer())
        .get(roleEndpoint(randomUUID()))
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);
    });

    it('rejects unauthenticated audit access', async () => {
      await request(app.getHttpServer()).get(auditEndpoint).expect(401);
    });
  });

  describe('Administrative role listing', () => {
    it('returns target roles for ADMIN', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const student = await createUser(RoleCode.STUDENT);

      const response = await request(app.getHttpServer())
        .get(roleEndpoint(student.userId))
        .set('Authorization', authorization(admin))
        .expect('Cache-Control', 'no-store')
        .expect(200);

      expect(response.body).toMatchObject({
        userId: student.userId,

        roles: [
          {
            code: RoleCode.STUDENT,
          },
        ],
      });
    });

    it('rejects ordinary users', async () => {
      const student = await createUser(RoleCode.STUDENT);

      await request(app.getHttpServer())
        .get(roleEndpoint(student.userId))
        .set('Authorization', authorization(student))
        .expect(403);
    });

    it('prevents ADMIN from managing SUPER_ADMIN targets', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const superAdmin = await createUser(RoleCode.SUPER_ADMIN);

      await request(app.getHttpServer())
        .get(roleEndpoint(superAdmin.userId))
        .set('Authorization', authorization(admin))
        .expect(403);
    });

    it('returns 404 for an unknown target', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      await request(app.getHttpServer())
        .get(roleEndpoint(randomUUID()))
        .set('Authorization', authorization(admin))
        .expect(404);
    });
  });

  describe('Role assignment', () => {
    it('persists role assignment and audit event', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const student = await createUser(RoleCode.STUDENT);

      const response = await request(app.getHttpServer())
        .put(
          roleEndpoint(
            student.userId,

            RoleCode.CONTENT_MANAGER,
          ),
        )
        .set('Authorization', authorization(admin))
        .set(
          'X-Step-Up-Authorization',
          await stepUpAuthorization(
            admin,
            roleEndpoint(
              student.userId,

              RoleCode.CONTENT_MANAGER,
            ),
            StepUpOperation.ASSIGN_ROLE,
          ),
        )
        .expect(200);

      expect(response.body).toMatchObject({
        success: true,

        userId: student.userId,

        roleCode: RoleCode.CONTENT_MANAGER,

        changed: true,

        revokedSessions: 1,
      });

      expect(
        await hasRole(
          student.userId,

          RoleCode.CONTENT_MANAGER,
        ),
      ).toBe(true);

      const audit = await prisma.securityAuditEvent.findFirst({
        where: {
          actorUserId: admin.userId,

          targetUserId: student.userId,

          action: SecurityAuditAction.ROLE_ASSIGNED,
        },
      });

      expect(audit).toMatchObject({
        actorSessionId: admin.sessionId,

        actorType: SecurityAuditActorType.USER,

        outcome: SecurityAuditOutcome.SUCCESS,

        roleCode: RoleCode.CONTENT_MANAGER,
      });
    });

    it('invalidates target JWT after role assignment', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const student = await createUser(RoleCode.STUDENT);

      await request(app.getHttpServer())
        .put(
          roleEndpoint(
            student.userId,

            RoleCode.CONTENT_MANAGER,
          ),
        )
        .set('Authorization', authorization(admin))
        .set(
          'X-Step-Up-Authorization',
          await stepUpAuthorization(
            admin,
            roleEndpoint(
              student.userId,

              RoleCode.CONTENT_MANAGER,
            ),
            StepUpOperation.ASSIGN_ROLE,
          ),
        )
        .expect(200);

      await request(app.getHttpServer())
        .get('/api/v1/users/me/authorization')
        .set('Authorization', authorization(student))
        .expect(401);

      const persisted = await prisma.session.findUniqueOrThrow({
        where: {
          id: student.sessionId,
        },
      });

      expect(persisted).toMatchObject({
        status: SessionStatus.REVOKED,

        revocationReason: SessionRevocationReason.SECURITY_POLICY,
      });
    });

    it('preserves the administrator session', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const student = await createUser(RoleCode.STUDENT);

      await request(app.getHttpServer())
        .put(
          roleEndpoint(
            student.userId,

            RoleCode.CONTENT_MANAGER,
          ),
        )
        .set('Authorization', authorization(admin))
        .set(
          'X-Step-Up-Authorization',
          await stepUpAuthorization(
            admin,
            roleEndpoint(
              student.userId,

              RoleCode.CONTENT_MANAGER,
            ),
            StepUpOperation.ASSIGN_ROLE,
          ),
        )
        .expect(200);

      await request(app.getHttpServer())
        .get('/api/v1/users/me/authorization')
        .set('Authorization', authorization(admin))
        .expect(200);
    });

    it('prevents administrator self-promotion', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      await request(app.getHttpServer())
        .put(
          roleEndpoint(
            admin.userId,

            RoleCode.SUPER_ADMIN,
          ),
        )
        .set('Authorization', authorization(admin))
        .set(
          'X-Step-Up-Authorization',
          await stepUpAuthorization(
            admin,
            roleEndpoint(
              admin.userId,

              RoleCode.SUPER_ADMIN,
            ),
            StepUpOperation.ASSIGN_ROLE,
          ),
        )
        .expect(403);

      expect(
        await hasRole(
          admin.userId,

          RoleCode.SUPER_ADMIN,
        ),
      ).toBe(false);
    });

    it.each([RoleCode.ADMIN, RoleCode.SUPER_ADMIN])(
      'prevents ADMIN from assigning %s',
      async (roleCode) => {
        const admin = await createUser(RoleCode.ADMIN);

        const student = await createUser(RoleCode.STUDENT);

        await request(app.getHttpServer())
          .put(
            roleEndpoint(
              student.userId,

              roleCode,
            ),
          )
          .set('Authorization', authorization(admin))
          .expect(403);

        expect(
          await hasRole(
            student.userId,

            roleCode,
          ),
        ).toBe(false);
      },
    );

    it('allows SUPER_ADMIN to assign ADMIN', async () => {
      const superAdmin = await createUser(RoleCode.SUPER_ADMIN);

      const student = await createUser(RoleCode.STUDENT);

      await request(app.getHttpServer())
        .put(
          roleEndpoint(
            student.userId,

            RoleCode.ADMIN,
          ),
        )
        .set('Authorization', authorization(superAdmin))
        .set(
          'X-Step-Up-Authorization',
          await stepUpAuthorization(
            superAdmin,
            roleEndpoint(
              student.userId,

              RoleCode.ADMIN,
            ),
            StepUpOperation.ASSIGN_ROLE,
          ),
        )
        .expect(200);

      expect(
        await hasRole(
          student.userId,

          RoleCode.ADMIN,
        ),
      ).toBe(true);
    });

    it('preserves sessions for no-change assignment', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const student = await createUser(
        RoleCode.STUDENT,

        RoleCode.CONTENT_MANAGER,
      );

      const response = await request(app.getHttpServer())
        .put(
          roleEndpoint(
            student.userId,

            RoleCode.CONTENT_MANAGER,
          ),
        )
        .set('Authorization', authorization(admin))
        .set(
          'X-Step-Up-Authorization',
          await stepUpAuthorization(
            admin,
            roleEndpoint(
              student.userId,

              RoleCode.CONTENT_MANAGER,
            ),
            StepUpOperation.ASSIGN_ROLE,
          ),
        )
        .expect(200);

      expect(response.body).toMatchObject({
        changed: false,

        revokedSessions: 0,
      });

      await request(app.getHttpServer())
        .get('/api/v1/users/me/authorization')
        .set('Authorization', authorization(student))
        .expect(200);
    });
  });

  describe('Role revocation', () => {
    it('revokes roles and target sessions', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const target = await createUser(
        RoleCode.STUDENT,

        RoleCode.CONTENT_MANAGER,
      );

      const response = await request(app.getHttpServer())
        .delete(
          roleEndpoint(
            target.userId,

            RoleCode.CONTENT_MANAGER,
          ),
        )
        .set('Authorization', authorization(admin))
        .set(
          'X-Step-Up-Authorization',
          await stepUpAuthorization(
            admin,
            roleEndpoint(
              target.userId,

              RoleCode.CONTENT_MANAGER,
            ),
            StepUpOperation.REVOKE_ROLE,
          ),
        )
        .expect(200);

      expect(response.body).toMatchObject({
        changed: true,

        revokedSessions: 1,
      });

      expect(
        await hasRole(
          target.userId,

          RoleCode.CONTENT_MANAGER,
        ),
      ).toBe(false);

      expect(
        await hasRole(
          target.userId,

          RoleCode.STUDENT,
        ),
      ).toBe(true);

      await request(app.getHttpServer())
        .get('/api/v1/users/me/authorization')
        .set('Authorization', authorization(target))
        .expect(401);
    });

    it('prevents administrator self-revocation', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      await request(app.getHttpServer())
        .delete(
          roleEndpoint(
            admin.userId,

            RoleCode.ADMIN,
          ),
        )
        .set('Authorization', authorization(admin))
        .set(
          'X-Step-Up-Authorization',
          await stepUpAuthorization(
            admin,
            roleEndpoint(
              admin.userId,

              RoleCode.ADMIN,
            ),
            StepUpOperation.REVOKE_ROLE,
          ),
        )
        .expect(403);
    });

    it('rejects administrator revocation of privileged targets', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const target = await createUser(RoleCode.SUPER_ADMIN);

      await request(app.getHttpServer())
        .delete(
          roleEndpoint(
            target.userId,

            RoleCode.SUPER_ADMIN,
          ),
        )
        .set('Authorization', authorization(admin))
        .set(
          'X-Step-Up-Authorization',
          await stepUpAuthorization(
            admin,
            roleEndpoint(
              target.userId,

              RoleCode.SUPER_ADMIN,
            ),
            StepUpOperation.REVOKE_ROLE,
          ),
        )
        .expect(403);
    });
  });

  describe('Immediate permission revocation', () => {
    it('rejects an existing JWT after permission removal', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const student = await createUser(RoleCode.STUDENT);

      const role = await prisma.role.findUniqueOrThrow({
        where: {
          code: RoleCode.ADMIN,
        },
      });

      const permission = await prisma.permission.findUniqueOrThrow({
        where: {
          code: IDENTITY_PERMISSION.ROLE_ASSIGN,
        },
      });

      const key = {
        roleId: role.id,

        permissionId: permission.id,
      };

      await prisma.rolePermission.delete({
        where: {
          roleId_permissionId: key,
        },
      });

      try {
        await request(app.getHttpServer())
          .put(
            roleEndpoint(
              student.userId,

              RoleCode.CONTENT_MANAGER,
            ),
          )
          .set('Authorization', authorization(admin))
          .set(
            'X-Step-Up-Authorization',
            await stepUpAuthorization(
              admin,
              roleEndpoint(
                student.userId,

                RoleCode.CONTENT_MANAGER,
              ),
              StepUpOperation.ASSIGN_ROLE,
            ),
          )
          .expect(403);

        expect(
          await hasRole(
            student.userId,

            RoleCode.CONTENT_MANAGER,
          ),
        ).toBe(false);
      } finally {
        await prisma.rolePermission.upsert({
          where: {
            roleId_permissionId: key,
          },

          create: key,

          update: {},
        });
      }
    });
  });

  describe('Real Redis rate limiting', () => {
    it('rejects requests after mutation quota exhaustion', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const target = await createUser(
        RoleCode.STUDENT,

        RoleCode.CONTENT_MANAGER,
      );

      const endpoint = roleEndpoint(
        target.userId,

        RoleCode.CONTENT_MANAGER,
      );

      for (let index = 0; index < 10; index++) {
        await request(app.getHttpServer())
          .put(endpoint)
          .set('Authorization', authorization(admin))
          .set(
            'X-Step-Up-Authorization',
            await stepUpAuthorization(
              admin,
              endpoint,
              StepUpOperation.ASSIGN_ROLE,
            ),
          )
          .expect(200);
      }

      const response = await request(app.getHttpServer())
        .put(endpoint)
        .set('Authorization', authorization(admin))
        .set(
          'X-Step-Up-Authorization',
          await stepUpAuthorization(
            admin,
            endpoint,
            StepUpOperation.ASSIGN_ROLE,
          ),
        )
        .expect(429);

      expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);

      expect(response.headers['x-ratelimit-remaining']).toBe('0');
    });

    it('isolates administrator rate-limit quotas', async () => {
      const first = await createUser(RoleCode.ADMIN);

      const second = await createUser(RoleCode.ADMIN);

      const target = await createUser(
        RoleCode.STUDENT,

        RoleCode.CONTENT_MANAGER,
      );

      const endpoint = roleEndpoint(
        target.userId,

        RoleCode.CONTENT_MANAGER,
      );

      for (let index = 0; index < 10; index++) {
        await request(app.getHttpServer())
          .put(endpoint)
          .set('Authorization', authorization(first))
          .set(
            'X-Step-Up-Authorization',
            await stepUpAuthorization(
              first,
              endpoint,
              StepUpOperation.ASSIGN_ROLE,
            ),
          )
          .expect(200);
      }

      await request(app.getHttpServer())
        .put(endpoint)
        .set('Authorization', authorization(first))
        .set(
          'X-Step-Up-Authorization',
          await stepUpAuthorization(
            first,
            endpoint,
            StepUpOperation.ASSIGN_ROLE,
          ),
        )
        .expect(429);

      await request(app.getHttpServer())
        .put(endpoint)
        .set('Authorization', authorization(second))
        .set(
          'X-Step-Up-Authorization',
          await stepUpAuthorization(
            second,
            endpoint,
            StepUpOperation.ASSIGN_ROLE,
          ),
        )
        .expect(200);
    });
  });

  describe('Security audit API', () => {
    it('rejects ADMIN audit access', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      await request(app.getHttpServer())
        .get(auditEndpoint)
        .set('Authorization', authorization(admin))
        .expect(403);
    });

    it('returns persisted role mutation audit events', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const superAdmin = await createUser(RoleCode.SUPER_ADMIN);

      const target = await createUser(RoleCode.STUDENT);

      await request(app.getHttpServer())
        .put(
          roleEndpoint(
            target.userId,

            RoleCode.CONTENT_MANAGER,
          ),
        )
        .set('Authorization', authorization(admin))
        .set(
          'X-Step-Up-Authorization',
          await stepUpAuthorization(
            admin,
            roleEndpoint(
              target.userId,

              RoleCode.CONTENT_MANAGER,
            ),
            StepUpOperation.ASSIGN_ROLE,
          ),
        )
        .expect(200);

      const response = await request(app.getHttpServer())
        .get(auditEndpoint)
        .query({
          targetUserId: target.userId,

          action: 'ROLE_ASSIGNED',
        })
        .set('Authorization', authorization(superAdmin))
        .expect('Cache-Control', 'no-store')
        .expect(200);

      expect(response.body.items).toHaveLength(1);

      expect(response.body.items[0]).toMatchObject({
        actorUserId: admin.userId,

        targetUserId: target.userId,

        roleCode: RoleCode.CONTENT_MANAGER,

        action: 'ROLE_ASSIGNED',

        outcome: 'SUCCESS',
      });
    });

    it('supports cursor pagination over persisted audit events', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const superAdmin = await createUser(RoleCode.SUPER_ADMIN);

      const target = await createUser(RoleCode.STUDENT);

      const endpoint = roleEndpoint(
        target.userId,

        RoleCode.CONTENT_MANAGER,
      );

      await request(app.getHttpServer())
        .put(endpoint)
        .set('Authorization', authorization(admin))
        .set(
          'X-Step-Up-Authorization',
          await stepUpAuthorization(
            admin,
            endpoint,
            StepUpOperation.ASSIGN_ROLE,
          ),
        )
        .expect(200);

      await request(app.getHttpServer())
        .delete(endpoint)
        .set('Authorization', authorization(admin))
        .set(
          'X-Step-Up-Authorization',
          await stepUpAuthorization(
            admin,
            endpoint,
            StepUpOperation.REVOKE_ROLE,
          ),
        )
        .expect(200);

      const first = await request(app.getHttpServer())
        .get(auditEndpoint)
        .query({
          targetUserId: target.userId,

          limit: 1,
        })
        .set('Authorization', authorization(superAdmin))
        .expect(200);

      expect(first.body.items).toHaveLength(1);

      expect(first.body.pagination.hasMore).toBe(true);

      const second = await request(app.getHttpServer())
        .get(auditEndpoint)
        .query({
          targetUserId: target.userId,

          limit: 1,

          cursor: first.body.pagination.nextCursor,
        })
        .set('Authorization', authorization(superAdmin))
        .expect(200);

      expect(second.body.items).toHaveLength(1);

      expect(second.body.items[0].id).not.toBe(first.body.items[0].id);

      expect(second.body.pagination.hasMore).toBe(false);
    });

    it.each([
      { limit: 0 },
      { limit: 101 },
      { limit: '1.5' },
      { cursor: 'invalid' },
      { action: 'INVALID' },
      { actorUserId: 'invalid' },
      { targetUserId: 'invalid' },
      { roleCode: 'INVALID' },
      { from: 'invalid' },
      { unexpected: 'value' },
    ])('rejects invalid audit query %j', async (query) => {
      const superAdmin = await createUser(RoleCode.SUPER_ADMIN);

      await request(app.getHttpServer())
        .get(auditEndpoint)
        .query(query)
        .set('Authorization', authorization(superAdmin))
        .expect(400);
    });
  });

  describe('Real step-up authorization enforcement', () => {
    it('rejects role assignment without step-up authorization', async () => {
      const admin = await createUser(RoleCode.ADMIN);
      const target = await createUser(RoleCode.STUDENT);

      await request(app.getHttpServer())
        .put(roleEndpoint(target.userId, RoleCode.CONTENT_MANAGER))
        .set('Authorization', authorization(admin))
        .expect(403);

      expect(await hasRole(target.userId, RoleCode.CONTENT_MANAGER)).toBe(
        false,
      );
    });

    it('rejects role revocation without step-up authorization', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const target = await createUser(
        RoleCode.STUDENT,
        RoleCode.CONTENT_MANAGER,
      );

      await request(app.getHttpServer())
        .delete(roleEndpoint(target.userId, RoleCode.CONTENT_MANAGER))
        .set('Authorization', authorization(admin))
        .expect(403);

      expect(await hasRole(target.userId, RoleCode.CONTENT_MANAGER)).toBe(true);
    });

    it('rejects replay of a consumed authorization', async () => {
      const admin = await createUser(RoleCode.ADMIN);
      const target = await createUser(RoleCode.STUDENT);

      const endpoint = roleEndpoint(target.userId, RoleCode.CONTENT_MANAGER);

      const token = await stepUpAuthorization(
        admin,
        endpoint,
        StepUpOperation.ASSIGN_ROLE,
      );

      await request(app.getHttpServer())
        .put(endpoint)
        .set('Authorization', authorization(admin))
        .set('X-Step-Up-Authorization', token)
        .expect(200);

      await request(app.getHttpServer())
        .put(endpoint)
        .set('Authorization', authorization(admin))
        .set('X-Step-Up-Authorization', token)
        .expect(403);

      expect(await hasRole(target.userId, RoleCode.CONTENT_MANAGER)).toBe(true);

      expect(
        await prisma.securityAuditEvent.count({
          where: {
            actorUserId: admin.userId,
            targetUserId: target.userId,
            action: SecurityAuditAction.ROLE_ASSIGNED,
          },
        }),
      ).toBe(1);
    });

    it('rejects assignment authorization used for revocation', async () => {
      const admin = await createUser(RoleCode.ADMIN);

      const target = await createUser(
        RoleCode.STUDENT,
        RoleCode.CONTENT_MANAGER,
      );

      const endpoint = roleEndpoint(target.userId, RoleCode.CONTENT_MANAGER);

      const token = await stepUpAuthorization(
        admin,
        endpoint,
        StepUpOperation.ASSIGN_ROLE,
      );

      await request(app.getHttpServer())
        .delete(endpoint)
        .set('Authorization', authorization(admin))
        .set('X-Step-Up-Authorization', token)
        .expect(403);

      expect(await hasRole(target.userId, RoleCode.CONTENT_MANAGER)).toBe(true);
    });
  });
});
