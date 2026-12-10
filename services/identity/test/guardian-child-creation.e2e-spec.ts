import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import request from 'supertest';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module.js';
import { configureApplication } from '../src/config/app.configuration.js';

import {
  AccountDeletionSource,
  GuardianChildRelationshipStatus,
  RoleCode,
  SessionStatus,
  SessionRevocationReason,
  UserStatus,
} from '../src/generated/prisma/enums.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { SessionService } from '../src/modules/session/services/session.service.js';

import { AccessTokenService } from '../src/modules/token/services/access-token.service.js';

import { IDENTITY_PERMISSION } from '../src/modules/authorization/constants/permission.constants.js';

import { seedAuthorization } from '../prisma/seed/authorization.seed.js';

import {
  createAuthenticatedTestUser,
  type AuthenticatedTestUser,
} from './helpers/admin-auth-test-fixture.js';

import { assertUserAdministrationTestEnvironment } from './helpers/user-administration-permission-test-fixture.js';

describe('Guardian child creation E2E', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let sessions: SessionService;
  let tokens: AccessTokenService;

  let permissionMapping: { roleId: string; permissionId: string } | undefined;

  let originalPermissionGranted = false;

  const guardianIds = new Set<string>();

  const endpoint = '/api/v1/guardian/children';

  function assertEnvironment(): void {
    assertUserAdministrationTestEnvironment();

    if (
      !process.env.REDIS_URL ||
      process.env.OUTBOX_WORKER_ENABLED !== 'false'
    ) {
      throw new Error('Isolated E2E configuration required');
    }

    const redis = new URL(process.env.REDIS_URL);

    if (
      redis.protocol !== 'redis:' ||
      !['localhost', '127.0.0.1', '[::1]'].includes(redis.hostname) ||
      redis.pathname !== '/1' ||
      redis.search ||
      redis.hash
    ) {
      throw new Error('Unsafe Redis configuration');
    }
  }

  async function createActor(
    ...roles: RoleCode[]
  ): Promise<AuthenticatedTestUser> {
    const actor = await createAuthenticatedTestUser(
      prisma,
      sessions,
      tokens,
      roles,
    );

    guardianIds.add(actor.userId);

    return actor;
  }

  function createChild(
    actor: AuthenticatedTestUser,
    body: Record<string, unknown> = {
      displayName: 'Test Child',
    },
  ) {
    return request(app.getHttpServer())
      .post(endpoint)
      .set('Authorization', `Bearer ${actor.accessToken}`)
      .send(body);
  }

  async function countChildren(guardianUserId: string): Promise<number> {
    return prisma.guardianChildRelationship.count({
      where: { guardianUserId },
    });
  }

  async function grantCreatePermission(): Promise<void> {
    if (!permissionMapping) {
      throw new Error('Permission mapping not initialized');
    }

    await prisma.rolePermission.createMany({
      data: [permissionMapping],
      skipDuplicates: true,
    });
  }

  async function removeCreatePermission(): Promise<void> {
    if (!permissionMapping) {
      throw new Error('Permission mapping not initialized');
    }

    await prisma.rolePermission.deleteMany({
      where: permissionMapping,
    });
  }

  async function cleanupUsers(): Promise<void> {
    const ids = [...guardianIds];

    if (!prisma || ids.length === 0) {
      return;
    }

    await prisma.$transaction(async (tx) => {
      const relationships = await tx.guardianChildRelationship.findMany({
        where: {
          guardianUserId: { in: ids },
        },
        select: {
          id: true,
          childUserId: true,
        },
      });

      const childIds = [
        ...new Set(
          relationships.map((relationship) => relationship.childUserId),
        ),
      ];

      const allIds = [...new Set([...ids, ...childIds])];

      const relationshipIds = relationships.map(
        (relationship) => relationship.id,
      );

      await tx.guardianConsentRecord.deleteMany({
        where: {
          relationshipId: {
            in: relationshipIds,
          },
        },
      });

      await tx.guardianChildAuditEvent.deleteMany({
        where: {
          relationshipId: {
            in: relationshipIds,
          },
        },
      });

      await tx.guardianChildRelationship.deleteMany({
        where: {
          guardianUserId: { in: ids },
        },
      });

      await tx.childProfile.deleteMany({
        where: {
          userId: { in: childIds },
        },
      });

      await tx.accountLifecycleAuditEvent.deleteMany({
        where: {
          OR: [
            { actorUserId: { in: allIds } },
            { targetUserId: { in: allIds } },
          ],
        },
      });

      await tx.securityAuditEvent.deleteMany({
        where: {
          OR: [
            { actorUserId: { in: allIds } },
            { targetUserId: { in: allIds } },
          ],
        },
      });

      await tx.user.deleteMany({
        where: {
          id: { in: allIds },
        },
      });
    });

    guardianIds.clear();
  }

  beforeAll(async () => {
    assertEnvironment();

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

    const role = await prisma.role.findUniqueOrThrow({
      where: {
        code: RoleCode.PARENT,
      },
    });

    const permission = await prisma.permission.findUniqueOrThrow({
      where: {
        code: IDENTITY_PERMISSION.GUARDIAN_CHILDREN_CREATE,
      },
    });

    permissionMapping = {
      roleId: role.id,
      permissionId: permission.id,
    };

    originalPermissionGranted =
      (await prisma.rolePermission.count({
        where: permissionMapping,
      })) > 0;

    await grantCreatePermission();
  });

  afterEach(async () => {
    try {
      await cleanupUsers();
    } finally {
      if (permissionMapping) {
        await grantCreatePermission();
      }
    }
  });

  afterAll(async () => {
    try {
      await cleanupUsers();
    } finally {
      try {
        if (permissionMapping) {
          if (originalPermissionGranted) {
            await grantCreatePermission();
          } else {
            await removeCreatePermission();
          }
        }
      } finally {
        await app?.close();
      }
    }
  });

  async function withManagementPermissions(
    permissions: {
      read: boolean;
      update: boolean;
    },
    callback: () => Promise<void>,
  ): Promise<void> {
    const role = await prisma.role.findUniqueOrThrow({
      where: {
        code: RoleCode.PARENT,
      },
    });

    const requested = [
      {
        code: IDENTITY_PERMISSION.GUARDIAN_CHILDREN_READ,
        granted: permissions.read,
      },
      {
        code: IDENTITY_PERMISSION.GUARDIAN_CHILDREN_UPDATE,
        granted: permissions.update,
      },
    ];

    const mappings = await Promise.all(
      requested.map(async (item) => {
        const permission = await prisma.permission.findUniqueOrThrow({
          where: {
            code: item.code,
          },
        });

        const mapping = {
          roleId: role.id,
          permissionId: permission.id,
        };

        const original =
          (await prisma.rolePermission.count({
            where: mapping,
          })) > 0;

        return {
          mapping,
          original,
          granted: item.granted,
        };
      }),
    );

    try {
      await prisma.$transaction(async (tx) => {
        for (const item of mappings) {
          if (item.granted) {
            await tx.rolePermission.createMany({
              data: [item.mapping],
              skipDuplicates: true,
            });
          } else {
            await tx.rolePermission.deleteMany({
              where: item.mapping,
            });
          }
        }
      });

      await callback();
    } finally {
      await prisma.$transaction(async (tx) => {
        for (const item of mappings) {
          if (item.original) {
            await tx.rolePermission.createMany({
              data: [item.mapping],
              skipDuplicates: true,
            });
          } else {
            await tx.rolePermission.deleteMany({
              where: item.mapping,
            });
          }
        }
      });
    }
  }

  function listChildren(
    actor: AuthenticatedTestUser,
    query: {
      limit?: string | number;
      offset?: string | number;
    } = {},
  ) {
    return request(app.getHttpServer())
      .get(endpoint)
      .set('Authorization', `Bearer ${actor.accessToken}`)
      .query(query);
  }

  function getChild(actor: AuthenticatedTestUser, childUserId: string) {
    return request(app.getHttpServer())
      .get(`${endpoint}/${childUserId}`)
      .set('Authorization', `Bearer ${actor.accessToken}`);
  }

  function updateChild(
    actor: AuthenticatedTestUser,
    childUserId: string,
    body: Record<string, unknown>,
  ) {
    return request(app.getHttpServer())
      .patch(`${endpoint}/${childUserId}`)
      .set('Authorization', `Bearer ${actor.accessToken}`)
      .send(body);
  }

  describe('Authentication and authorization', () => {
    it('rejects unauthenticated requests', async () => {
      await request(app.getHttpServer())
        .post(endpoint)
        .send({ displayName: 'Test Child' })
        .expect(401);
    });

    it('rejects invalid access tokens', async () => {
      await request(app.getHttpServer())
        .post(endpoint)
        .set('Authorization', 'Bearer invalid-token')
        .send({ displayName: 'Test Child' })
        .expect(401);
    });

    it('rejects a Parent without create permission', async () => {
      const parent = await createActor(RoleCode.PARENT);

      await removeCreatePermission();

      try {
        await createChild(parent).expect(403);

        expect(await countChildren(parent.userId)).toBe(0);
      } finally {
        await grantCreatePermission();
      }
    });

    it.each([RoleCode.STUDENT, RoleCode.ADMIN, RoleCode.SUPER_ADMIN])(
      'rejects %s without the Parent role',
      async (role) => {
        const actor = await createActor(role);

        await createChild(actor).expect(403);

        expect(await countChildren(actor.userId)).toBe(0);
      },
    );

    it('rejects a revoked guardian session', async () => {
      const parent = await createActor(RoleCode.PARENT);

      await prisma.session.update({
        where: {
          id: parent.sessionId,
        },
        data: {
          status: SessionStatus.REVOKED,
          revokedAt: new Date(),
          revocationReason: SessionRevocationReason.ACCOUNT_SUSPENDED,
        },
      });

      await createChild(parent).expect(401);

      expect(await countChildren(parent.userId)).toBe(0);
    });
  });

  describe('Child creation', () => {
    it('creates a pending child profile for the authenticated Parent', async () => {
      const parent = await createActor(RoleCode.PARENT);

      const response = await createChild(parent, {
        displayName: '  Test Child  ',
      }).expect(201);

      expect(response.headers['cache-control']).toContain('no-store');

      expect(response.body).toEqual({
        userId: expect.any(String),
        displayName: 'Test Child',
        status: UserStatus.PENDING_VERIFICATION,
        relationshipId: expect.any(String),
        relationshipStatus: GuardianChildRelationshipStatus.ACTIVE,
        createdAt: expect.any(String),
      });

      const child = await prisma.user.findUniqueOrThrow({
        where: {
          id: response.body.userId,
        },
        include: {
          credential: true,
          roles: true,
          childProfile: true,
        },
      });

      expect(child.email).toBeNull();
      expect(child.emailVerifiedAt).toBeNull();
      expect(child.credential).toBeNull();
      expect(child.roles).toHaveLength(0);
      expect(child.deletedAt).toBeNull();
      expect(child.childProfile).not.toBeNull();

      const relationship =
        await prisma.guardianChildRelationship.findUniqueOrThrow({
          where: {
            id: response.body.relationshipId,
          },
        });

      expect(relationship.guardianUserId).toBe(parent.userId);

      expect(relationship.childUserId).toBe(child.id);
      expect(relationship.endedAt).toBeNull();

      expect(
        await prisma.session.count({
          where: {
            userId: child.id,
          },
        }),
      ).toBe(0);
    });

    it('supports multiple children under one Parent', async () => {
      const parent = await createActor(RoleCode.PARENT);

      const first = await createChild(parent, {
        displayName: 'First Child',
      }).expect(201);

      const second = await createChild(parent, {
        displayName: 'Second Child',
      }).expect(201);

      expect(first.body.userId).not.toBe(second.body.userId);

      expect(await countChildren(parent.userId)).toBe(2);
    });

    it('isolates children belonging to different Parents', async () => {
      const firstParent = await createActor(RoleCode.PARENT);
      const secondParent = await createActor(RoleCode.PARENT);

      const first = await createChild(firstParent).expect(201);
      const second = await createChild(secondParent).expect(201);

      expect(first.body.userId).not.toBe(second.body.userId);

      const firstRelationships =
        await prisma.guardianChildRelationship.findMany({
          where: {
            guardianUserId: firstParent.userId,
          },
        });

      expect(firstRelationships).toHaveLength(1);

      expect(firstRelationships[0]?.childUserId).toBe(first.body.userId);

      expect(await countChildren(secondParent.userId)).toBe(1);
    });

    it('normalizes Unicode display names', async () => {
      const parent = await createActor(RoleCode.PARENT);

      const response = await createChild(parent, {
        displayName: '  Cafe\u0301  ',
      }).expect(201);

      expect(response.body.displayName).toBe('Café');
    });

    it('accepts Hindi display names', async () => {
      const parent = await createActor(RoleCode.PARENT);

      const response = await createChild(parent, {
        displayName: 'आरव कुमार',
      }).expect(201);

      expect(response.body.displayName).toBe('आरव कुमार');
    });
  });

  describe('Input validation and mass assignment protection', () => {
    it.each([
      {},
      { displayName: null },
      { displayName: 123 },
      { displayName: [] },
      { displayName: {} },
      { displayName: '' },
      { displayName: '   ' },
      { displayName: 'A' },
      { displayName: 'A'.repeat(151) },
      { displayName: 'Child\nName' },
      { displayName: 'Child\u0000Name' },
    ])('rejects invalid input: %j', async (body) => {
      const parent = await createActor(RoleCode.PARENT);

      await createChild(parent, body).expect(400);

      expect(await countChildren(parent.userId)).toBe(0);
    });

    it.each([
      ['guardianUserId', randomUUID()],
      ['childUserId', randomUUID()],
      ['userId', randomUUID()],
      ['role', RoleCode.SUPER_ADMIN],
      ['roles', [RoleCode.SUPER_ADMIN]],
      ['status', UserStatus.ACTIVE],
      ['email', 'child@example.test'],
      ['password', 'UnapprovedPassword123!'],
      ['emailVerifiedAt', new Date().toISOString()],
      ['consentGranted', true],
      ['deletedAt', null],
    ])('rejects client-controlled field %s', async (field, value) => {
      const parent = await createActor(RoleCode.PARENT);

      await createChild(parent, {
        displayName: 'Test Child',
        [field]: value,
      }).expect(400);

      expect(await countChildren(parent.userId)).toBe(0);
    });
  });

  describe('Child profile management', () => {
    const fullPermissions = {
      read: true,
      update: true,
    };

    describe('Listing and pagination', () => {
      it('returns an empty list for a Parent without children', async () => {
        await withManagementPermissions(fullPermissions, async () => {
          const parent = await createActor(RoleCode.PARENT);

          const response = await listChildren(parent).expect(200);

          expect(response.body).toEqual({
            items: [],
            pagination: {
              limit: 20,
              offset: 0,
              total: 0,
              hasMore: false,
            },
          });

          expect(response.headers['cache-control']).toContain('no-store');
        });
      });

      it('lists only children owned by the authenticated Parent', async () => {
        await withManagementPermissions(fullPermissions, async () => {
          const first = await createActor(RoleCode.PARENT);
          const second = await createActor(RoleCode.PARENT);

          const ownChild = await createChild(first).expect(201);

          const otherChild = await createChild(second).expect(201);

          const response = await listChildren(first).expect(200);

          expect(response.body.items).toEqual([ownChild.body]);

          expect(response.body.pagination.total).toBe(1);

          expect(
            response.body.items.map((item: { userId: string }) => item.userId),
          ).not.toContain(otherChild.body.userId);
        });
      });

      it('supports deterministic pagination without duplicate records', async () => {
        await withManagementPermissions(fullPermissions, async () => {
          const parent = await createActor(RoleCode.PARENT);

          const createdIds: string[] = [];

          for (let index = 0; index < 3; index += 1) {
            const child = await createChild(parent, {
              displayName: `Child ${index + 1}`,
            }).expect(201);

            createdIds.push(child.body.userId);
          }

          const firstPage = await listChildren(parent, {
            limit: 2,
            offset: 0,
          }).expect(200);

          const secondPage = await listChildren(parent, {
            limit: 2,
            offset: 2,
          }).expect(200);

          expect(firstPage.body.pagination).toEqual({
            limit: 2,
            offset: 0,
            total: 3,
            hasMore: true,
          });

          expect(secondPage.body.pagination).toEqual({
            limit: 2,
            offset: 2,
            total: 3,
            hasMore: false,
          });

          const returnedIds = [
            ...firstPage.body.items,
            ...secondPage.body.items,
          ].map((item: { userId: string }) => item.userId);

          expect(new Set(returnedIds).size).toBe(3);

          expect([...returnedIds].sort()).toEqual([...createdIds].sort());
        });
      });

      it.each([
        { limit: 0 },
        { limit: -1 },
        { limit: 101 },
        { limit: 1.5 },
        { limit: 'invalid' },
        { offset: -1 },
        { offset: 1.5 },
        { offset: 100001 },
        { offset: 'invalid' },
      ])('rejects invalid pagination: %j', async (query) => {
        await withManagementPermissions(fullPermissions, async () => {
          const parent = await createActor(RoleCode.PARENT);

          await listChildren(parent, query).expect(400);
        });
      });
    });

    describe('Child details and ownership', () => {
      it('returns only the approved child response fields', async () => {
        await withManagementPermissions(fullPermissions, async () => {
          const parent = await createActor(RoleCode.PARENT);

          const child = await createChild(parent).expect(201);

          const response = await getChild(parent, child.body.userId).expect(
            200,
          );

          expect(response.body).toEqual(child.body);

          expect(response.headers['cache-control']).toContain('no-store');

          expect(response.headers.pragma).toBe('no-cache');
        });
      });

      it('does not reveal another Parent child', async () => {
        await withManagementPermissions(fullPermissions, async () => {
          const owner = await createActor(RoleCode.PARENT);
          const stranger = await createActor(RoleCode.PARENT);

          const child = await createChild(owner).expect(201);

          await getChild(stranger, child.body.userId).expect(404);
        });
      });

      it('returns not found for an unknown child UUID', async () => {
        await withManagementPermissions(fullPermissions, async () => {
          const parent = await createActor(RoleCode.PARENT);

          await getChild(parent, randomUUID()).expect(404);
        });
      });

      it('rejects an invalid child UUID', async () => {
        await withManagementPermissions(fullPermissions, async () => {
          const parent = await createActor(RoleCode.PARENT);

          await getChild(parent, 'invalid-uuid').expect(400);
        });
      });
    });

    describe('Independent permissions', () => {
      it('rejects list and details without read permission', async () => {
        await withManagementPermissions(
          { read: false, update: true },
          async () => {
            const parent = await createActor(RoleCode.PARENT);

            const child = await createChild(parent).expect(201);

            await listChildren(parent).expect(403);

            await getChild(parent, child.body.userId).expect(403);
          },
        );
      });

      it('rejects editing when only read permission is granted', async () => {
        await withManagementPermissions(
          { read: true, update: false },
          async () => {
            const parent = await createActor(RoleCode.PARENT);

            const child = await createChild(parent).expect(201);

            await getChild(parent, child.body.userId).expect(200);

            await updateChild(parent, child.body.userId, {
              displayName: 'Unauthorized Change',
            }).expect(403);

            const persisted = await prisma.user.findUniqueOrThrow({
              where: { id: child.body.userId },
            });

            expect(persisted.displayName).toBe('Test Child');
          },
        );
      });

      it('allows editing with update permission but without read permission', async () => {
        await withManagementPermissions(
          { read: false, update: true },
          async () => {
            const parent = await createActor(RoleCode.PARENT);

            const child = await createChild(parent).expect(201);

            const response = await updateChild(parent, child.body.userId, {
              displayName: 'Updated Child',
            }).expect(200);

            expect(response.body.displayName).toBe('Updated Child');

            expect(response.body.changed).toBe(true);

            await getChild(parent, child.body.userId).expect(403);
          },
        );
      });
    });

    describe('Child editing', () => {
      it('updates only the child display name', async () => {
        await withManagementPermissions(fullPermissions, async () => {
          const parent = await createActor(RoleCode.PARENT);

          const child = await createChild(parent).expect(201);

          const response = await updateChild(parent, child.body.userId, {
            displayName: '  Updated Child  ',
          }).expect(200);

          expect(response.body).toEqual({
            ...child.body,
            displayName: 'Updated Child',
            changed: true,
          });

          expect(response.headers['cache-control']).toContain('no-store');

          expect(response.headers.pragma).toBe('no-cache');

          const persisted = await prisma.user.findUniqueOrThrow({
            where: { id: child.body.userId },
            include: {
              credential: true,
              roles: true,
            },
          });

          expect(persisted.displayName).toBe('Updated Child');

          expect(persisted.status).toBe(UserStatus.PENDING_VERIFICATION);

          expect(persisted.email).toBeNull();
          expect(persisted.credential).toBeNull();
          expect(persisted.roles).toHaveLength(0);
        });
      });

      it('returns changed false for an unchanged name', async () => {
        await withManagementPermissions(fullPermissions, async () => {
          const parent = await createActor(RoleCode.PARENT);

          const child = await createChild(parent).expect(201);

          const response = await updateChild(parent, child.body.userId, {
            displayName: 'Test Child',
          }).expect(200);

          expect(response.body.changed).toBe(false);
        });
      });

      it('prevents editing another Parent child', async () => {
        await withManagementPermissions(fullPermissions, async () => {
          const owner = await createActor(RoleCode.PARENT);
          const stranger = await createActor(RoleCode.PARENT);

          const child = await createChild(owner).expect(201);

          await updateChild(stranger, child.body.userId, {
            displayName: 'Unauthorized Change',
          }).expect(404);

          const persisted = await prisma.user.findUniqueOrThrow({
            where: { id: child.body.userId },
          });

          expect(persisted.displayName).toBe('Test Child');
        });
      });

      it.each([
        {},
        { displayName: null },
        { displayName: '' },
        { displayName: 'A' },
        { displayName: 'A'.repeat(151) },
        { displayName: 'Invalid\nName' },
        { displayName: 'Child', status: UserStatus.ACTIVE },
        { displayName: 'Child', role: RoleCode.SUPER_ADMIN },
        { displayName: 'Child', guardianUserId: randomUUID() },
        { displayName: 'Child', email: 'child@example.test' },
        { displayName: 'Child', consentGranted: true },
        { displayName: 'Child', deletedAt: null },
      ])('rejects invalid or unauthorized update: %j', async (body) => {
        await withManagementPermissions(fullPermissions, async () => {
          const parent = await createActor(RoleCode.PARENT);

          const child = await createChild(parent).expect(201);

          await updateChild(parent, child.body.userId, body).expect(400);

          const persisted = await prisma.user.findUniqueOrThrow({
            where: { id: child.body.userId },
          });

          expect(persisted.displayName).toBe('Test Child');
        });
      });
    });

    describe('Relationship and lifecycle protection', () => {
      it('excludes children whose guardian relationship has ended', async () => {
        await withManagementPermissions(fullPermissions, async () => {
          const parent = await createActor(RoleCode.PARENT);

          const child = await createChild(parent).expect(201);

          await prisma.guardianChildRelationship.update({
            where: { id: child.body.relationshipId },
            data: {
              status: GuardianChildRelationshipStatus.ENDED,
              endedAt: new Date(),
            },
          });

          const list = await listChildren(parent).expect(200);

          expect(list.body.items).toEqual([]);
          expect(list.body.pagination.total).toBe(0);

          await getChild(parent, child.body.userId).expect(404);

          await updateChild(parent, child.body.userId, {
            displayName: 'Unauthorized Change',
          }).expect(404);
        });
      });

      it('excludes soft-deleted children from ordinary operations', async () => {
        await withManagementPermissions(fullPermissions, async () => {
          const parent = await createActor(RoleCode.PARENT);

          const child = await createChild(parent).expect(201);

          await prisma.user.update({
            where: { id: child.body.userId },
            data: {
              status: UserStatus.DEACTIVATED,
              statusBeforeDeletion: UserStatus.PENDING_VERIFICATION,
              deletedAt: new Date(),
              deletedByUserId: parent.userId,
              deletionReason: 'Guardian management E2E test fixture',
              authVersion: { increment: 1 },
            },
          });

          const list = await listChildren(parent).expect(200);

          expect(list.body.items).toEqual([]);
          expect(list.body.pagination.total).toBe(0);

          await getChild(parent, child.body.userId).expect(404);

          await updateChild(parent, child.body.userId, {
            displayName: 'Unauthorized Change',
          }).expect(404);
        });
      });
    });

    describe('Authentication', () => {
      it('rejects unauthenticated management requests', async () => {
        const childUserId = randomUUID();

        await request(app.getHttpServer()).get(endpoint).expect(401);

        await request(app.getHttpServer())
          .get(`${endpoint}/${childUserId}`)
          .expect(401);

        await request(app.getHttpServer())
          .patch(`${endpoint}/${childUserId}`)
          .send({ displayName: 'Unauthorized Change' })
          .expect(401);
      });

      it.each([RoleCode.STUDENT, RoleCode.ADMIN, RoleCode.SUPER_ADMIN])(
        'rejects management by %s without Parent role',
        async (role) => {
          const actor = await createActor(role);
          const childUserId = randomUUID();

          await listChildren(actor).expect(403);

          await getChild(actor, childUserId).expect(403);

          await updateChild(actor, childUserId, {
            displayName: 'Unauthorized Change',
          }).expect(403);
        },
      );
    });
  });

  const lifecycleReason = 'Guardian requested child account lifecycle change';

  async function withLifecyclePermissions(
    permissions: {
      delete: boolean;
      restore: boolean;
      deletedList: boolean;
    },
    callback: () => Promise<void>,
  ): Promise<void> {
    const role = await prisma.role.findUniqueOrThrow({
      where: { code: RoleCode.PARENT },
    });

    const requested = [
      {
        code: IDENTITY_PERMISSION.GUARDIAN_CHILDREN_DELETE,
        granted: permissions.delete,
      },
      {
        code: IDENTITY_PERMISSION.GUARDIAN_CHILDREN_RESTORE,
        granted: permissions.restore,
      },
      {
        code: IDENTITY_PERMISSION.GUARDIAN_CHILDREN_DELETED_LIST,
        granted: permissions.deletedList,
      },
    ];

    const mappings = await Promise.all(
      requested.map(async (item) => {
        const permission = await prisma.permission.findUniqueOrThrow({
          where: { code: item.code },
        });

        const mapping = {
          roleId: role.id,
          permissionId: permission.id,
        };

        return {
          mapping,
          granted: item.granted,
          original:
            (await prisma.rolePermission.count({
              where: mapping,
            })) > 0,
        };
      }),
    );

    async function applyMappings(restoreOriginal: boolean): Promise<void> {
      await prisma.$transaction(async (tx) => {
        for (const item of mappings) {
          const granted = restoreOriginal ? item.original : item.granted;

          if (granted) {
            await tx.rolePermission.createMany({
              data: [item.mapping],
              skipDuplicates: true,
            });
          } else {
            await tx.rolePermission.deleteMany({
              where: item.mapping,
            });
          }
        }
      });
    }

    try {
      await applyMappings(false);
      await callback();
    } finally {
      await applyMappings(true);
    }
  }

  function deleteChild(
    actor: AuthenticatedTestUser,
    childUserId: string,
    body: Record<string, unknown> = {
      reason: lifecycleReason,
    },
  ) {
    return request(app.getHttpServer())
      .delete(`${endpoint}/${childUserId}`)
      .set('Authorization', `Bearer ${actor.accessToken}`)
      .send(body);
  }

  function restoreChild(
    actor: AuthenticatedTestUser,
    childUserId: string,
    body: Record<string, unknown> = {
      reason: lifecycleReason,
    },
  ) {
    return request(app.getHttpServer())
      .post(`${endpoint}/${childUserId}/restore`)
      .set('Authorization', `Bearer ${actor.accessToken}`)
      .send(body);
  }

  function listDeletedChildren(
    actor: AuthenticatedTestUser,
    query: {
      limit?: string | number;
      offset?: string | number;
    } = {},
  ) {
    return request(app.getHttpServer())
      .get(`${endpoint}/deleted`)
      .set('Authorization', `Bearer ${actor.accessToken}`)
      .query(query);
  }

  describe('Guardian child lifecycle', () => {
    const allLifecyclePermissions = {
      delete: true,
      restore: true,
      deletedList: true,
    };

    it('soft deletes an owned child and preserves its relationship', async () => {
      await withLifecyclePermissions(allLifecyclePermissions, async () => {
        const parent = await createActor(RoleCode.PARENT);

        const child = await createChild(parent).expect(201);

        const before = await prisma.user.findUniqueOrThrow({
          where: { id: child.body.userId },
        });

        const response = await deleteChild(parent, child.body.userId).expect(
          200,
        );

        expect(response.body).toMatchObject({
          success: true,
          userId: child.body.userId,
          status: UserStatus.DEACTIVATED,
          changed: true,
          revokedSessions: 0,
        });

        expect(response.headers['cache-control']).toContain('no-store');

        const persisted = await prisma.user.findUniqueOrThrow({
          where: { id: child.body.userId },
          include: { childProfile: true },
        });

        expect(persisted.status).toBe(UserStatus.DEACTIVATED);
        expect(persisted.deletedAt).toBeInstanceOf(Date);
        expect(persisted.deletedByUserId).toBe(parent.userId);

        expect(persisted.statusBeforeDeletion).toBe(
          UserStatus.PENDING_VERIFICATION,
        );

        expect(persisted.authVersion).toBe(before.authVersion + 1);

        expect(persisted.childProfile).not.toBeNull();

        const relationship =
          await prisma.guardianChildRelationship.findUniqueOrThrow({
            where: { id: child.body.relationshipId },
          });

        expect(relationship.status).toBe(
          GuardianChildRelationshipStatus.ACTIVE,
        );

        expect(relationship.endedAt).toBeNull();
      });
    });

    it('handles repeated deletion without changing the original timestamp', async () => {
      await withLifecyclePermissions(allLifecyclePermissions, async () => {
        const parent = await createActor(RoleCode.PARENT);
        const child = await createChild(parent).expect(201);

        const first = await deleteChild(parent, child.body.userId).expect(200);

        const second = await deleteChild(parent, child.body.userId).expect(200);

        expect(first.body.changed).toBe(true);
        expect(second.body.changed).toBe(false);
        expect(second.body.revokedSessions).toBe(0);

        expect(second.body.deletedAt).toBe(first.body.deletedAt);
      });
    });

    it('restores a deleted child to pending verification', async () => {
      await withLifecyclePermissions(allLifecyclePermissions, async () => {
        const parent = await createActor(RoleCode.PARENT);
        const child = await createChild(parent).expect(201);

        await deleteChild(parent, child.body.userId).expect(200);

        const response = await restoreChild(parent, child.body.userId).expect(
          200,
        );

        expect(response.body).toMatchObject({
          success: true,
          userId: child.body.userId,
          previousStatus: UserStatus.DEACTIVATED,
          status: UserStatus.PENDING_VERIFICATION,
          deletedAt: null,
          changed: true,
        });

        const persisted = await prisma.user.findUniqueOrThrow({
          where: { id: child.body.userId },
          include: {
            credential: true,
            roles: true,
          },
        });

        expect(persisted.deletedAt).toBeNull();
        expect(persisted.deletedByUserId).toBeNull();
        expect(persisted.deletionReason).toBeNull();
        expect(persisted.statusBeforeDeletion).toBeNull();

        expect(persisted.email).toBeNull();
        expect(persisted.emailVerifiedAt).toBeNull();
        expect(persisted.credential).toBeNull();
        expect(persisted.roles).toHaveLength(0);
      });
    });

    it('handles repeated restoration safely', async () => {
      await withLifecyclePermissions(allLifecyclePermissions, async () => {
        const parent = await createActor(RoleCode.PARENT);
        const child = await createChild(parent).expect(201);

        await deleteChild(parent, child.body.userId).expect(200);

        await restoreChild(parent, child.body.userId).expect(200);

        const response = await restoreChild(parent, child.body.userId).expect(
          200,
        );

        expect(response.body.changed).toBe(false);

        expect(response.body.status).toBe(UserStatus.PENDING_VERIFICATION);
      });
    });

    it('prevents deletion by another guardian', async () => {
      await withLifecyclePermissions(allLifecyclePermissions, async () => {
        const owner = await createActor(RoleCode.PARENT);
        const stranger = await createActor(RoleCode.PARENT);

        const child = await createChild(owner).expect(201);

        await deleteChild(stranger, child.body.userId).expect(404);

        const persisted = await prisma.user.findUniqueOrThrow({
          where: { id: child.body.userId },
        });

        expect(persisted.deletedAt).toBeNull();
      });
    });

    it('prevents restoration by another guardian', async () => {
      await withLifecyclePermissions(allLifecyclePermissions, async () => {
        const owner = await createActor(RoleCode.PARENT);
        const stranger = await createActor(RoleCode.PARENT);

        const child = await createChild(owner).expect(201);

        await deleteChild(owner, child.body.userId).expect(200);

        await restoreChild(stranger, child.body.userId).expect(404);

        const persisted = await prisma.user.findUniqueOrThrow({
          where: { id: child.body.userId },
        });

        expect(persisted.deletedAt).not.toBeNull();
      });
    });

    it('does not grant deletion through restoration permission', async () => {
      await withLifecyclePermissions(
        {
          delete: false,
          restore: true,
          deletedList: true,
        },
        async () => {
          const parent = await createActor(RoleCode.PARENT);
          const child = await createChild(parent).expect(201);

          await deleteChild(parent, child.body.userId).expect(403);
        },
      );
    });

    it('does not grant restoration through deletion permission', async () => {
      await withLifecyclePermissions(
        {
          delete: true,
          restore: false,
          deletedList: true,
        },
        async () => {
          const parent = await createActor(RoleCode.PARENT);
          const child = await createChild(parent).expect(201);

          await deleteChild(parent, child.body.userId).expect(200);

          await restoreChild(parent, child.body.userId).expect(403);
        },
      );
    });

    it('allows deletion without ordinary read or restore permission', async () => {
      await withManagementPermissions(
        { read: false, update: false },
        async () => {
          await withLifecyclePermissions(
            {
              delete: true,
              restore: false,
              deletedList: false,
            },
            async () => {
              const parent = await createActor(RoleCode.PARENT);
              const child = await createChild(parent).expect(201);

              await deleteChild(parent, child.body.userId).expect(200);

              await listChildren(parent).expect(403);
              await listDeletedChildren(parent).expect(403);
            },
          );
        },
      );
    });

    it('allows restoration without ordinary read or delete permission', async () => {
      await withManagementPermissions(
        { read: false, update: false },
        async () => {
          await withLifecyclePermissions(allLifecyclePermissions, async () => {
            const parent = await createActor(RoleCode.PARENT);
            const child = await createChild(parent).expect(201);

            await deleteChild(parent, child.body.userId).expect(200);

            await withLifecyclePermissions(
              {
                delete: false,
                restore: true,
                deletedList: false,
              },
              async () => {
                await restoreChild(parent, child.body.userId).expect(200);

                await listChildren(parent).expect(403);
              },
            );
          });
        },
      );
    });

    it('blocks deletion when multiple guardians are active', async () => {
      await withLifecyclePermissions(allLifecyclePermissions, async () => {
        const first = await createActor(RoleCode.PARENT);
        const second = await createActor(RoleCode.PARENT);

        const child = await createChild(first).expect(201);

        await prisma.guardianChildRelationship.create({
          data: {
            guardianUserId: second.userId,
            childUserId: child.body.userId,
            status: GuardianChildRelationshipStatus.ACTIVE,
          },
        });

        await deleteChild(first, child.body.userId).expect(409);

        await deleteChild(second, child.body.userId).expect(409);

        const persisted = await prisma.user.findUniqueOrThrow({
          where: { id: child.body.userId },
        });

        expect(persisted.deletedAt).toBeNull();
      });
    });

    it('blocks restoration when multiple guardians are active', async () => {
      await withLifecyclePermissions(allLifecyclePermissions, async () => {
        const first = await createActor(RoleCode.PARENT);
        const second = await createActor(RoleCode.PARENT);

        const child = await createChild(first).expect(201);

        await deleteChild(first, child.body.userId).expect(200);

        await prisma.guardianChildRelationship.create({
          data: {
            guardianUserId: second.userId,
            childUserId: child.body.userId,
            status: GuardianChildRelationshipStatus.ACTIVE,
          },
        });

        await restoreChild(first, child.body.userId).expect(409);
      });
    });

    it('blocks restoration of a child deleted by an administrator', async () => {
      await withLifecyclePermissions(allLifecyclePermissions, async () => {
        const parent = await createActor(RoleCode.PARENT);
        const administrator = await createActor(RoleCode.SUPER_ADMIN);

        const child = await createChild(parent).expect(201);

        await prisma.user.update({
          where: { id: child.body.userId },
          data: {
            status: UserStatus.DEACTIVATED,
            deletedAt: new Date(),
            deletedByUserId: administrator.userId,
            deletionReason: lifecycleReason,
            statusBeforeDeletion: UserStatus.PENDING_VERIFICATION,
          },
        });

        await restoreChild(parent, child.body.userId).expect(409);
      });
    });

    it.each([AccountDeletionSource.ADMINISTRATION, null])(
      'rejects guardian restoration for same-actor deletion with source %s',
      async (deletionSource) => {
        await withLifecyclePermissions(allLifecyclePermissions, async () => {
          const parent = await createActor(RoleCode.PARENT);

          const child = await createChild(parent).expect(201);

          const deletedAt = new Date();

          await prisma.user.update({
            where: { id: child.body.userId },
            data: {
              status: UserStatus.DEACTIVATED,
              deletedAt,
              deletedByUserId: parent.userId,
              deletionSource,
              deletionReason: lifecycleReason,
              statusBeforeDeletion: UserStatus.PENDING_VERIFICATION,
            },
          });

          await restoreChild(parent, child.body.userId).expect(409);

          await deleteChild(parent, child.body.userId).expect(409);

          const persisted = await prisma.user.findUniqueOrThrow({
            where: { id: child.body.userId },
          });

          expect(persisted.status).toBe(UserStatus.DEACTIVATED);
          expect(persisted.deletedAt).toEqual(deletedAt);
          expect(persisted.deletionSource).toBe(deletionSource);
        });
      },
    );

    it('persists guardian provenance and clears it after restoration', async () => {
      await withLifecyclePermissions(allLifecyclePermissions, async () => {
        const parent = await createActor(RoleCode.PARENT);

        const child = await createChild(parent).expect(201);

        await deleteChild(parent, child.body.userId).expect(200);

        const deleted = await prisma.user.findUniqueOrThrow({
          where: { id: child.body.userId },
        });

        expect(deleted.deletionSource).toBe(AccountDeletionSource.GUARDIAN);

        await restoreChild(parent, child.body.userId).expect(200);

        const restored = await prisma.user.findUniqueOrThrow({
          where: { id: child.body.userId },
        });

        expect(restored.deletionSource).toBeNull();
        expect(restored.deletedAt).toBeNull();
        expect(restored.authVersion).toBe(deleted.authVersion + 1);
      });
    });

    it('blocks deletion of a child with an independent email', async () => {
      await withLifecyclePermissions(allLifecyclePermissions, async () => {
        const parent = await createActor(RoleCode.PARENT);
        const child = await createChild(parent).expect(201);

        await prisma.user.update({
          where: { id: child.body.userId },
          data: {
            email: `${randomUUID()}@example.test`,
          },
        });

        await deleteChild(parent, child.body.userId).expect(409);
      });
    });

    it('blocks lifecycle operations after the guardian relationship ends', async () => {
      await withLifecyclePermissions(allLifecyclePermissions, async () => {
        const parent = await createActor(RoleCode.PARENT);
        const child = await createChild(parent).expect(201);

        await prisma.guardianChildRelationship.update({
          where: { id: child.body.relationshipId },
          data: {
            status: GuardianChildRelationshipStatus.ENDED,
            endedAt: new Date(),
          },
        });

        await deleteChild(parent, child.body.userId).expect(404);

        await restoreChild(parent, child.body.userId).expect(404);
      });
    });

    it('preserves lifecycle audit history across deletion and restoration', async () => {
      await withLifecyclePermissions(allLifecyclePermissions, async () => {
        const parent = await createActor(RoleCode.PARENT);
        const child = await createChild(parent).expect(201);

        await deleteChild(parent, child.body.userId).expect(200);

        await restoreChild(parent, child.body.userId).expect(200);

        const events = await prisma.accountLifecycleAuditEvent.findMany({
          where: {
            actorUserId: parent.userId,
            targetUserId: child.body.userId,
          },
        });

        expect(events).toHaveLength(2);

        expect(events).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              action: 'ACCOUNT_DELETED',
              previousStatus: UserStatus.PENDING_VERIFICATION,
              resultingStatus: UserStatus.DEACTIVATED,
              changed: true,
              reason: lifecycleReason,
            }),
            expect.objectContaining({
              action: 'ACCOUNT_RESTORED',
              previousStatus: UserStatus.DEACTIVATED,
              resultingStatus: UserStatus.PENDING_VERIFICATION,
              changed: true,
              reason: lifecycleReason,
            }),
          ]),
        );
      });
    });

    it('rejects lifecycle requests without authentication', async () => {
      const childUserId = randomUUID();

      await request(app.getHttpServer())
        .delete(`${endpoint}/${childUserId}`)
        .send({ reason: lifecycleReason })
        .expect(401);

      await request(app.getHttpServer())
        .post(`${endpoint}/${childUserId}/restore`)
        .send({ reason: lifecycleReason })
        .expect(401);

      await request(app.getHttpServer()).get(`${endpoint}/deleted`).expect(401);
    });

    it('rejects invalid lifecycle UUIDs', async () => {
      await withLifecyclePermissions(allLifecyclePermissions, async () => {
        const parent = await createActor(RoleCode.PARENT);

        await deleteChild(parent, 'invalid-uuid').expect(400);

        await restoreChild(parent, 'invalid-uuid').expect(400);
      });
    });

    it.each([
      {},
      { reason: null },
      { reason: '' },
      { reason: 'A' },
      { reason: 'A'.repeat(501) },
      { reason: lifecycleReason, status: UserStatus.ACTIVE },
      { reason: lifecycleReason, deletedByUserId: randomUUID() },
    ])('rejects invalid lifecycle payload: %j', async (body) => {
      await withLifecyclePermissions(allLifecyclePermissions, async () => {
        const parent = await createActor(RoleCode.PARENT);
        const child = await createChild(parent).expect(201);

        await deleteChild(parent, child.body.userId, body).expect(400);

        await restoreChild(parent, child.body.userId, body).expect(400);

        const persisted = await prisma.user.findUniqueOrThrow({
          where: { id: child.body.userId },
        });

        expect(persisted.deletedAt).toBeNull();
      });
    });
  });

  describe('Deleted child listing', () => {
    const allLifecyclePermissions = {
      delete: true,
      restore: true,
      deletedList: true,
    };

    it('returns an empty list when no deleted children exist', async () => {
      await withLifecyclePermissions(allLifecyclePermissions, async () => {
        const parent = await createActor(RoleCode.PARENT);

        const response = await listDeletedChildren(parent).expect(200);

        expect(response.body).toEqual({
          items: [],
          pagination: {
            limit: 20,
            offset: 0,
            total: 0,
            hasMore: false,
          },
        });
      });
    });

    it('returns only owned deleted children and minimal response fields', async () => {
      await withLifecyclePermissions(allLifecyclePermissions, async () => {
        const owner = await createActor(RoleCode.PARENT);
        const stranger = await createActor(RoleCode.PARENT);

        const ownDeleted = await createChild(owner).expect(201);

        await createChild(owner).expect(201);

        const otherDeleted = await createChild(stranger).expect(201);

        const deletion = await deleteChild(
          owner,
          ownDeleted.body.userId,
        ).expect(200);

        await deleteChild(stranger, otherDeleted.body.userId).expect(200);

        const response = await listDeletedChildren(owner).expect(200);

        expect(response.body.items).toEqual([
          {
            ...ownDeleted.body,
            status: UserStatus.DEACTIVATED,
            deletedAt: deletion.body.deletedAt,
          },
        ]);

        expect(response.body.pagination.total).toBe(1);

        expect(response.headers['cache-control']).toContain('no-store');

        expect(response.headers.pragma).toBe('no-cache');
      });
    });

    it('excludes children with ended guardian relationships', async () => {
      await withLifecyclePermissions(allLifecyclePermissions, async () => {
        const parent = await createActor(RoleCode.PARENT);
        const child = await createChild(parent).expect(201);

        await deleteChild(parent, child.body.userId).expect(200);

        await prisma.guardianChildRelationship.update({
          where: { id: child.body.relationshipId },
          data: {
            status: GuardianChildRelationshipStatus.ENDED,
            endedAt: new Date(),
          },
        });

        const response = await listDeletedChildren(parent).expect(200);

        expect(response.body.items).toEqual([]);
        expect(response.body.pagination.total).toBe(0);
      });
    });

    it('moves children between ordinary and deleted listings', async () => {
      await withManagementPermissions(
        { read: true, update: false },
        async () => {
          await withLifecyclePermissions(allLifecyclePermissions, async () => {
            const parent = await createActor(RoleCode.PARENT);
            const child = await createChild(parent).expect(201);

            await deleteChild(parent, child.body.userId).expect(200);

            const ordinary = await listChildren(parent).expect(200);

            expect(ordinary.body.items).toEqual([]);

            await getChild(parent, child.body.userId).expect(404);

            const deleted = await listDeletedChildren(parent).expect(200);

            expect(deleted.body.pagination.total).toBe(1);

            await restoreChild(parent, child.body.userId).expect(200);

            const restored = await listChildren(parent).expect(200);

            expect(restored.body.items).toEqual([child.body]);

            const remaining = await listDeletedChildren(parent).expect(200);

            expect(remaining.body.items).toEqual([]);
            expect(remaining.body.pagination.total).toBe(0);
          });
        },
      );
    });

    it('does not grant deleted listing through ordinary read permission', async () => {
      await withManagementPermissions(
        { read: true, update: false },
        async () => {
          await withLifecyclePermissions(
            {
              delete: true,
              restore: true,
              deletedList: false,
            },
            async () => {
              const parent = await createActor(RoleCode.PARENT);

              await listChildren(parent).expect(200);
              await listDeletedChildren(parent).expect(403);
            },
          );
        },
      );
    });

    it('allows deleted listing without ordinary read or mutation permissions', async () => {
      await withManagementPermissions(
        { read: false, update: false },
        async () => {
          await withLifecyclePermissions(
            {
              delete: false,
              restore: false,
              deletedList: true,
            },
            async () => {
              const parent = await createActor(RoleCode.PARENT);

              await listDeletedChildren(parent).expect(200);
              await listChildren(parent).expect(403);
            },
          );
        },
      );
    });

    it('paginates deleted children without duplicate records', async () => {
      await withLifecyclePermissions(allLifecyclePermissions, async () => {
        const parent = await createActor(RoleCode.PARENT);

        const ids: string[] = [];

        for (let index = 0; index < 3; index += 1) {
          const child = await createChild(parent, {
            displayName: `Deleted Child ${index + 1}`,
          }).expect(201);

          ids.push(child.body.userId);

          await deleteChild(parent, child.body.userId).expect(200);
        }

        const first = await listDeletedChildren(parent, {
          limit: 2,
          offset: 0,
        }).expect(200);

        const second = await listDeletedChildren(parent, {
          limit: 2,
          offset: 2,
        }).expect(200);

        expect(first.body.pagination).toEqual({
          limit: 2,
          offset: 0,
          total: 3,
          hasMore: true,
        });

        expect(second.body.pagination).toEqual({
          limit: 2,
          offset: 2,
          total: 3,
          hasMore: false,
        });

        const returnedIds = [...first.body.items, ...second.body.items].map(
          (item: { userId: string }) => item.userId,
        );

        expect(new Set(returnedIds).size).toBe(3);
        expect(returnedIds.sort()).toEqual(ids.sort());
      });
    });

    it.each([
      { limit: 0 },
      { limit: 101 },
      { limit: 1.5 },
      { limit: 'invalid' },
      { offset: -1 },
      { offset: 100001 },
      { offset: 'invalid' },
    ])('rejects invalid deleted-list pagination: %j', async (query) => {
      await withLifecyclePermissions(allLifecyclePermissions, async () => {
        const parent = await createActor(RoleCode.PARENT);

        await listDeletedChildren(parent, query).expect(400);
      });
    });

    it('rejects lifecycle operations after guardian session revocation', async () => {
      await withLifecyclePermissions(allLifecyclePermissions, async () => {
        const parent = await createActor(RoleCode.PARENT);
        const child = await createChild(parent).expect(201);

        await prisma.session.update({
          where: { id: parent.sessionId },
          data: {
            status: SessionStatus.REVOKED,
            revokedAt: new Date(),
            revocationReason: SessionRevocationReason.ACCOUNT_SUSPENDED,
          },
        });

        await listDeletedChildren(parent).expect(401);

        await deleteChild(parent, child.body.userId).expect(401);

        await restoreChild(parent, child.body.userId).expect(401);
      });
    });
  });

  describe('Administrative child-account protection', () => {
    const adminEndpoint = '/api/v1/admin/users';

    const administrativeReason =
      'Administrative child account security investigation';

    const operations = [
      'suspend',
      'reactivate',
      'delete',
      'restore',
      'update',
    ] as const;

    type AdministrativeOperation = (typeof operations)[number];

    function mutateChild(
      actor: AuthenticatedTestUser,
      childUserId: string,
      operation: AdministrativeOperation,
    ) {
      const url = `${adminEndpoint}/${childUserId}`;

      const client = request(app.getHttpServer());

      const mutation =
        operation === 'delete'
          ? client.delete(url)
          : operation === 'update'
            ? client.patch(url)
            : client.post(`${url}/${operation}`);

      return mutation.set('Authorization', `Bearer ${actor.accessToken}`).send(
        operation === 'update'
          ? {
              displayName: 'Unauthorized administrative edit',
              reason: administrativeReason,
            }
          : {
              reason: administrativeReason,
            },
      );
    }

    it.each(operations)(
      'prevents Super Admin from performing ordinary %s on a child',
      async (operation) => {
        const parent = await createActor(RoleCode.PARENT);

        const administrator = await createActor(RoleCode.SUPER_ADMIN);

        const child = await createChild(parent).expect(201);

        const childUserId = child.body.userId;

        const before = await prisma.user.findUniqueOrThrow({
          where: { id: childUserId },
        });

        const auditCount = await prisma.accountLifecycleAuditEvent.count({
          where: { targetUserId: childUserId },
        });

        await mutateChild(administrator, childUserId, operation).expect(409);

        const after = await prisma.user.findUniqueOrThrow({
          where: { id: childUserId },
        });

        expect(after).toEqual(before);

        expect(
          await prisma.accountLifecycleAuditEvent.count({
            where: { targetUserId: childUserId },
          }),
        ).toBe(auditCount);

        expect(
          await prisma.guardianChildRelationship.count({
            where: {
              guardianUserId: parent.userId,
              childUserId,
              status: GuardianChildRelationshipStatus.ACTIVE,
              endedAt: null,
            },
          }),
        ).toBe(1);
      },
    );

    it('prevents administrative restoration of a guardian-deleted child', async () => {
      await withLifecyclePermissions(
        {
          delete: true,
          restore: true,
          deletedList: true,
        },
        async () => {
          const parent = await createActor(RoleCode.PARENT);

          const administrator = await createActor(RoleCode.SUPER_ADMIN);

          const child = await createChild(parent).expect(201);

          const childUserId = child.body.userId;

          await deleteChild(parent, childUserId).expect(200);

          const before = await prisma.user.findUniqueOrThrow({
            where: { id: childUserId },
          });

          await mutateChild(administrator, childUserId, 'restore').expect(409);

          const after = await prisma.user.findUniqueOrThrow({
            where: { id: childUserId },
          });

          expect(after).toEqual(before);

          expect(after.status).toBe(UserStatus.DEACTIVATED);

          expect(after.deletedAt).not.toBeNull();

          await restoreChild(parent, childUserId).expect(200);

          const restored = await prisma.user.findUniqueOrThrow({
            where: { id: childUserId },
          });

          expect(restored.deletedAt).toBeNull();

          expect(restored.status).toBe(UserStatus.PENDING_VERIFICATION);
        },
      );
    });

    it('preserves ordinary administrative user editing', async () => {
      const administrator = await createActor(RoleCode.SUPER_ADMIN);

      const student = await createActor(RoleCode.STUDENT);

      await request(app.getHttpServer())
        .patch(`${adminEndpoint}/${student.userId}`)
        .set('Authorization', `Bearer ${administrator.accessToken}`)
        .send({
          displayName: 'Updated Adult Student',
          reason: administrativeReason,
        })
        .expect(200);

      const updated = await prisma.user.findUniqueOrThrow({
        where: { id: student.userId },
      });

      expect(updated.displayName).toBe('Updated Adult Student');

      expect(updated.status).toBe(UserStatus.ACTIVE);
    });

    it('preserves ordinary administrative suspension and reactivation', async () => {
      const administrator = await createActor(RoleCode.SUPER_ADMIN);

      const student = await createActor(RoleCode.STUDENT);

      await mutateChild(administrator, student.userId, 'suspend').expect(200);

      const suspended = await prisma.user.findUniqueOrThrow({
        where: { id: student.userId },
      });

      expect(suspended.status).toBe(UserStatus.SUSPENDED);

      await mutateChild(administrator, student.userId, 'reactivate').expect(
        200,
      );

      const reactivated = await prisma.user.findUniqueOrThrow({
        where: { id: student.userId },
      });

      expect(reactivated.status).toBe(UserStatus.ACTIVE);
    });

    it('preserves ordinary administrative deletion and restoration', async () => {
      const administrator = await createActor(RoleCode.SUPER_ADMIN);

      const student = await createActor(RoleCode.STUDENT);

      await mutateChild(administrator, student.userId, 'delete').expect(200);

      const deleted = await prisma.user.findUniqueOrThrow({
        where: { id: student.userId },
      });

      expect(deleted.deletedAt).not.toBeNull();

      expect(deleted.status).toBe(UserStatus.DEACTIVATED);

      await mutateChild(administrator, student.userId, 'restore').expect(200);

      const restored = await prisma.user.findUniqueOrThrow({
        where: { id: student.userId },
      });

      expect(restored.deletedAt).toBeNull();

      expect(restored.status).toBe(UserStatus.ACTIVE);
    });
  });

  describe('Guardian child audit persistence', () => {
    it('records child creation against the exact guardian relationship', async () => {
      const parent = await createActor(RoleCode.PARENT);

      const response = await createChild(parent).expect(201);

      const events = await prisma.guardianChildAuditEvent.findMany({
        where: {
          relationshipId: response.body.relationshipId,
        },
      });

      expect(events).toHaveLength(1);

      expect(events[0]).toMatchObject({
        relationshipId: response.body.relationshipId,
        actorUserId: parent.userId,
        action: 'CHILD_CREATED',
        changed: true,
      });

      expect(events[0]?.actorSessionId).toBeTruthy();
    });

    it('does not create guardian audit events for unauthorized creation', async () => {
      const student = await createActor(RoleCode.STUDENT);

      await createChild(student).expect(403);

      expect(
        await prisma.guardianChildAuditEvent.count({
          where: {
            actorUserId: student.userId,
          },
        }),
      ).toBe(0);

      expect(
        await prisma.guardianChildRelationship.count({
          where: {
            guardianUserId: student.userId,
          },
        }),
      ).toBe(0);
    });
  });

  describe('Guardian consent and audit security', () => {
    const consentPermissions = {
      read: 'guardian.consent.read',
      declare: 'guardian.consent.declare',
      withdraw: 'guardian.consent.withdraw',
      audit: 'guardian.audit.read',
    } as const;

    const policyIds = new Set<string>();

    async function withConsentPermissions(
      grants: {
        read: boolean;
        declare: boolean;
        withdraw: boolean;
        audit: boolean;
      },
      callback: () => Promise<void>,
    ): Promise<void> {
      const parentRole = await prisma.role.findUniqueOrThrow({
        where: {
          code: RoleCode.PARENT,
        },
      });

      const permissions = await prisma.permission.findMany({
        where: {
          code: {
            in: Object.values(consentPermissions),
          },
        },
      });

      expect(permissions).toHaveLength(4);

      const permissionIds = permissions.map((permission) => permission.id);

      const original = await prisma.rolePermission.findMany({
        where: {
          roleId: parentRole.id,
          permissionId: {
            in: permissionIds,
          },
        },
        select: {
          roleId: true,
          permissionId: true,
        },
      });

      try {
        await prisma.$transaction(async (transaction) => {
          await transaction.rolePermission.deleteMany({
            where: {
              roleId: parentRole.id,
              permissionId: {
                in: permissionIds,
              },
            },
          });

          for (const [key, enabled] of Object.entries(grants)) {
            if (!enabled) {
              continue;
            }

            const code =
              consentPermissions[key as keyof typeof consentPermissions];

            const permission = permissions.find((item) => item.code === code);

            if (!permission) {
              throw new Error('Consent test permission not found');
            }

            await transaction.rolePermission.create({
              data: {
                roleId: parentRole.id,
                permissionId: permission.id,
              },
            });
          }
        });

        await callback();
      } finally {
        await prisma.$transaction(async (transaction) => {
          await transaction.rolePermission.deleteMany({
            where: {
              roleId: parentRole.id,
              permissionId: {
                in: permissionIds,
              },
            },
          });

          if (original.length > 0) {
            await transaction.rolePermission.createMany({
              data: original,
              skipDuplicates: true,
            });
          }
        });
      }
    }

    const allPermissions = {
      read: true,
      declare: true,
      withdraw: true,
      audit: true,
    };

    async function createConsentFixture() {
      const parent = await createActor(RoleCode.PARENT);

      const child = await createChild(parent).expect(201);

      const policy = await prisma.consentPolicyVersion.create({
        data: {
          policyCode: `guardian-test-${child.body.userId}`,
          version: '1.0',
          documentHash: 'a'.repeat(64),
        },
      });

      policyIds.add(policy.id);

      const relationship =
        await prisma.guardianChildRelationship.findUniqueOrThrow({
          where: {
            id: child.body.relationshipId,
          },
        });

      return {
        parent,
        childUserId: relationship.childUserId,
        relationshipId: relationship.id,
        policyVersionId: policy.id,
      };
    }

    async function insertDeclaration(
      fixture: Awaited<ReturnType<typeof createConsentFixture>>,
    ) {
      return prisma.guardianConsentRecord.create({
        data: {
          relationshipId: fixture.relationshipId,
          policyVersionId: fixture.policyVersionId,
          actorUserId: fixture.parent.userId,
          actorSessionId: fixture.parent.sessionId,
          action: 'DECLARED',
        },
      });
    }

    function getConsents(
      actor: AuthenticatedTestUser,
      childUserId: string,
      query: {
        limit?: number;
        offset?: number;
      } = {},
    ) {
      return request(app.getHttpServer())
        .get(`${endpoint}/${childUserId}/consents`)
        .set('Authorization', `Bearer ${actor.accessToken}`)
        .query(query);
    }

    function getAudit(actor: AuthenticatedTestUser, childUserId: string) {
      return request(app.getHttpServer())
        .get(`${endpoint}/${childUserId}/audit`)
        .set('Authorization', `Bearer ${actor.accessToken}`);
    }

    function withdrawConsent(
      actor: AuthenticatedTestUser,
      childUserId: string,
      policyVersionId: string,
    ) {
      return request(app.getHttpServer())
        .post(`${endpoint}/${childUserId}/consents/withdrawals`)
        .set('Authorization', `Bearer ${actor.accessToken}`)
        .send({
          policyVersionId,
        });
    }

    afterEach(async () => {
      if (policyIds.size === 0) {
        return;
      }

      const ids = [...policyIds];

      await prisma.$transaction(async (transaction) => {
        await transaction.guardianConsentRecord.deleteMany({
          where: {
            policyVersionId: {
              in: ids,
            },
          },
        });

        await transaction.consentPolicyVersion.deleteMany({
          where: {
            id: {
              in: ids,
            },
          },
        });
      });

      policyIds.clear();
    });

    it('requires authentication for consent history', async () => {
      const fixture = await createConsentFixture();

      await request(app.getHttpServer())
        .get(`${endpoint}/${fixture.childUserId}/consents`)
        .expect(401);
    });

    it('requires authentication for audit history', async () => {
      const fixture = await createConsentFixture();

      await request(app.getHttpServer())
        .get(`${endpoint}/${fixture.childUserId}/audit`)
        .expect(401);
    });

    it('returns authorized consent history without internal metadata', async () => {
      await withConsentPermissions(allPermissions, async () => {
        const fixture = await createConsentFixture();

        const declaration = await insertDeclaration(fixture);

        const response = await getConsents(
          fixture.parent,
          fixture.childUserId,
        ).expect(200);

        expect(response.body.items).toHaveLength(1);

        expect(response.body.items[0]).toEqual({
          recordId: declaration.id,
          policyVersionId: fixture.policyVersionId,
          policyCode: `guardian-test-${fixture.childUserId}`,
          policyVersion: '1.0',
          documentHash: 'a'.repeat(64),
          action: 'DECLARED',
          recordedAt: declaration.recordedAt.toISOString(),
        });

        expect(response.headers['cache-control']).toContain('no-store');
      });
    });

    it('returns child creation audit without actor metadata', async () => {
      await withConsentPermissions(allPermissions, async () => {
        const fixture = await createConsentFixture();

        const response = await getAudit(
          fixture.parent,
          fixture.childUserId,
        ).expect(200);

        expect(response.body.items).toHaveLength(1);

        expect(response.body.items[0]).toEqual({
          eventId: expect.any(String),
          action: 'CHILD_CREATED',
          changed: true,
          createdAt: expect.any(String),
        });

        expect(response.headers['cache-control']).toContain('no-store');
      });
    });

    it('requires independent consent read permission', async () => {
      await withConsentPermissions(
        {
          ...allPermissions,
          read: false,
        },
        async () => {
          const fixture = await createConsentFixture();

          await getConsents(fixture.parent, fixture.childUserId).expect(403);

          await getAudit(fixture.parent, fixture.childUserId).expect(200);
        },
      );
    });

    it('requires independent audit read permission', async () => {
      await withConsentPermissions(
        {
          ...allPermissions,
          audit: false,
        },
        async () => {
          const fixture = await createConsentFixture();

          await getAudit(fixture.parent, fixture.childUserId).expect(403);

          await getConsents(fixture.parent, fixture.childUserId).expect(200);
        },
      );
    });

    it('requires independent withdrawal permission', async () => {
      await withConsentPermissions(
        {
          ...allPermissions,
          withdraw: false,
        },
        async () => {
          const fixture = await createConsentFixture();

          await insertDeclaration(fixture);

          await withdrawConsent(
            fixture.parent,
            fixture.childUserId,
            fixture.policyVersionId,
          ).expect(403);

          expect(
            await prisma.guardianConsentRecord.count({
              where: {
                relationshipId: fixture.relationshipId,
              },
            }),
          ).toBe(1);
        },
      );
    });

    it('rejects cross-guardian history and withdrawal requests', async () => {
      await withConsentPermissions(allPermissions, async () => {
        const fixture = await createConsentFixture();

        await insertDeclaration(fixture);

        const outsider = await createActor(RoleCode.PARENT);

        await getConsents(outsider, fixture.childUserId).expect(404);

        await getAudit(outsider, fixture.childUserId).expect(404);

        await withdrawConsent(
          outsider,
          fixture.childUserId,
          fixture.policyVersionId,
        ).expect(404);
      });
    });

    it('isolates consent history between guardians of the same child', async () => {
      await withConsentPermissions(allPermissions, async () => {
        const fixture = await createConsentFixture();

        await insertDeclaration(fixture);

        const secondGuardian = await createActor(RoleCode.PARENT);

        await prisma.guardianChildRelationship.create({
          data: {
            guardianUserId: secondGuardian.userId,
            childUserId: fixture.childUserId,
            status: 'ACTIVE',
          },
        });

        const response = await getConsents(
          secondGuardian,
          fixture.childUserId,
        ).expect(200);

        expect(response.body.items).toEqual([]);

        const audit = await getAudit(
          secondGuardian,
          fixture.childUserId,
        ).expect(200);

        expect(audit.body.items).toEqual([]);

        await withdrawConsent(
          secondGuardian,
          fixture.childUserId,
          fixture.policyVersionId,
        ).expect(409);
      });
    });

    it('rejects Super Admin without guardian ownership', async () => {
      const fixture = await createConsentFixture();

      const administrator = await createActor(RoleCode.SUPER_ADMIN);

      await getConsents(administrator, fixture.childUserId).expect(403);

      await getAudit(administrator, fixture.childUserId).expect(403);

      await withdrawConsent(
        administrator,
        fixture.childUserId,
        fixture.policyVersionId,
      ).expect(403);
    });

    it('records withdrawal and audit atomically', async () => {
      await withConsentPermissions(allPermissions, async () => {
        const fixture = await createConsentFixture();

        await insertDeclaration(fixture);

        const response = await withdrawConsent(
          fixture.parent,
          fixture.childUserId,
          fixture.policyVersionId,
        ).expect(200);

        expect(response.body).toMatchObject({
          policyVersionId: fixture.policyVersionId,
          action: 'WITHDRAWN',
          changed: true,
        });

        expect(
          await prisma.guardianConsentRecord.count({
            where: {
              relationshipId: fixture.relationshipId,
            },
          }),
        ).toBe(2);

        expect(
          await prisma.guardianChildAuditEvent.count({
            where: {
              relationshipId: fixture.relationshipId,
              action: 'CONSENT_WITHDRAWN',
            },
          }),
        ).toBe(1);
      });
    });

    it('returns the original record for repeated withdrawal', async () => {
      await withConsentPermissions(allPermissions, async () => {
        const fixture = await createConsentFixture();

        await insertDeclaration(fixture);

        const first = await withdrawConsent(
          fixture.parent,
          fixture.childUserId,
          fixture.policyVersionId,
        ).expect(200);

        const second = await withdrawConsent(
          fixture.parent,
          fixture.childUserId,
          fixture.policyVersionId,
        ).expect(200);

        expect(second.body).toEqual({
          ...first.body,
          changed: false,
        });

        expect(
          await prisma.guardianConsentRecord.count({
            where: {
              relationshipId: fixture.relationshipId,
              action: 'WITHDRAWN',
            },
          }),
        ).toBe(1);
      });
    });

    it('prevents duplicate concurrent withdrawals', async () => {
      await withConsentPermissions(allPermissions, async () => {
        const fixture = await createConsentFixture();

        await insertDeclaration(fixture);

        const responses = await Promise.all([
          withdrawConsent(
            fixture.parent,
            fixture.childUserId,
            fixture.policyVersionId,
          ).expect(200),

          withdrawConsent(
            fixture.parent,
            fixture.childUserId,
            fixture.policyVersionId,
          ).expect(200),
        ]);

        expect(responses.map((response) => response.body.changed)).toEqual(
          expect.arrayContaining([true, false]),
        );

        expect(responses[0]?.body.recordId).toBe(responses[1]?.body.recordId);

        expect(
          await prisma.guardianConsentRecord.count({
            where: {
              relationshipId: fixture.relationshipId,
              action: 'WITHDRAWN',
            },
          }),
        ).toBe(1);

        expect(
          await prisma.guardianChildAuditEvent.count({
            where: {
              relationshipId: fixture.relationshipId,
              action: 'CONSENT_WITHDRAWN',
            },
          }),
        ).toBe(1);
      });
    });

    it('rejects withdrawal without a previous declaration', async () => {
      await withConsentPermissions(allPermissions, async () => {
        const fixture = await createConsentFixture();

        await withdrawConsent(
          fixture.parent,
          fixture.childUserId,
          fixture.policyVersionId,
        ).expect(409);
      });
    });

    it('rejects ended guardian relationships', async () => {
      await withConsentPermissions(allPermissions, async () => {
        const fixture = await createConsentFixture();

        await insertDeclaration(fixture);

        await prisma.guardianChildRelationship.update({
          where: {
            id: fixture.relationshipId,
          },
          data: {
            status: 'ENDED',
            endedAt: new Date(),
          },
        });

        await getConsents(fixture.parent, fixture.childUserId).expect(404);

        await getAudit(fixture.parent, fixture.childUserId).expect(404);

        await withdrawConsent(
          fixture.parent,
          fixture.childUserId,
          fixture.policyVersionId,
        ).expect(404);
      });
    });

    it('rejects unexpected withdrawal request properties', async () => {
      await withConsentPermissions(allPermissions, async () => {
        const fixture = await createConsentFixture();

        await request(app.getHttpServer())
          .post(`${endpoint}/${fixture.childUserId}/consents/withdrawals`)
          .set('Authorization', `Bearer ${fixture.parent.accessToken}`)
          .send({
            policyVersionId: fixture.policyVersionId,
            legallyVerified: true,
            childActivated: true,
          })
          .expect(400);
      });
    });

    it('does not expose the declaration endpoint before policy approval', async () => {
      await withConsentPermissions(allPermissions, async () => {
        const fixture = await createConsentFixture();

        await request(app.getHttpServer())
          .post(`${endpoint}/${fixture.childUserId}/consents/declarations`)
          .set('Authorization', `Bearer ${fixture.parent.accessToken}`)
          .send({
            policyVersionId: fixture.policyVersionId,
          })
          .expect(404);
      });
    });

    it('returns paginated consent history in event order', async () => {
      await withConsentPermissions(allPermissions, async () => {
        const fixture = await createConsentFixture();

        const declaration = await insertDeclaration(fixture);

        const withdrawal = await withdrawConsent(
          fixture.parent,
          fixture.childUserId,
          fixture.policyVersionId,
        ).expect(200);

        const first = await getConsents(fixture.parent, fixture.childUserId, {
          limit: 1,
          offset: 0,
        }).expect(200);

        expect(first.body.items[0].recordId).toBe(withdrawal.body.recordId);

        expect(first.body.pagination).toEqual({
          limit: 1,
          offset: 0,
          total: 2,
          hasMore: true,
        });

        const second = await getConsents(fixture.parent, fixture.childUserId, {
          limit: 1,
          offset: 1,
        }).expect(200);

        expect(second.body.items[0].recordId).toBe(declaration.id);

        expect(second.body.pagination.hasMore).toBe(false);
      });
    });

    it('preserves authorized history and withdrawal after child deletion', async () => {
      await withConsentPermissions(allPermissions, async () => {
        await withLifecyclePermissions(
          {
            delete: true,
            restore: true,
            deletedList: true,
          },
          async () => {
            const fixture = await createConsentFixture();

            await insertDeclaration(fixture);

            await deleteChild(fixture.parent, fixture.childUserId).expect(200);

            await getConsents(fixture.parent, fixture.childUserId).expect(200);

            await getAudit(fixture.parent, fixture.childUserId).expect(200);

            await withdrawConsent(
              fixture.parent,
              fixture.childUserId,
              fixture.policyVersionId,
            ).expect(200);

            const child = await prisma.user.findUniqueOrThrow({
              where: {
                id: fixture.childUserId,
              },
            });

            expect(child.deletedAt).not.toBeNull();

            expect(child.status).toBe(UserStatus.DEACTIVATED);
          },
        );
      });
    });
  });

  describe('Rate limiting', () => {
    it('rejects the sixth creation request within the rate limit window', async () => {
      const parent = await createActor(RoleCode.PARENT);

      for (let index = 0; index < 5; index += 1) {
        await createChild(parent, {
          displayName: `Test Child ${index + 1}`,
        }).expect(201);
      }

      const response = await createChild(parent, {
        displayName: 'Sixth Child',
      }).expect(429);

      expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);

      expect(await countChildren(parent.userId)).toBe(5);
    });
  });
});
