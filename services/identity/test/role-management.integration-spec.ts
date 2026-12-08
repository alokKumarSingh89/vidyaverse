import {
  createTestStepUpAuthorization,
  type StepUpTestInput,
} from './helpers/step-up-test-fixture.js';

import {
  ForbiddenException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { ConfigModule } from '@nestjs/config';

import { Test, type TestingModule } from '@nestjs/testing';

import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  RoleCode,
  SecurityAuditAction,
  SecurityAuditOutcome,
  StepUpOperation,
  StepUpChallengeStatus,
  SessionRevocationReason,
  SessionStatus,
  UserStatus,
} from '../src/generated/prisma/enums.js';

import { DatabaseModule } from '../src/modules/database/database.module.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { SecurityAuditService } from '../src/modules/security-audit/services/security-audit.service.js';

import { RoleManagementRepository } from '../src/modules/authorization/repositories/role-management.repository.js';

import { RoleManagementService } from '../src/modules/authorization/services/role-management.service.js';

import { RoleSessionInvalidationService } from '../src/modules/authorization/services/role-session-invalidation.service.js';

import { IDENTITY_PERMISSION } from '../src/modules/authorization/constants/permission.constants.js';

import {
  createRoleManagementTestUser,
  grantTestRolePermissions,
  hasTestUserRole,
  type RoleManagementTestUser,
} from './helpers/role-management-test-fixture.js';

describe('Role management PostgreSQL integration', () => {
  let module: TestingModule;

  let prisma: PrismaService;

  let service: RoleManagementService;

  let audit: SecurityAuditService;

  let invalidation: RoleSessionInvalidationService;

  let actor: RoleManagementTestUser;

  let target: RoleManagementTestUser;

  const createdUserIds = new Set<string>();

  const temporaryGrants: Array<{
    roleId: string;
    addedPermissionIds: string[];
  }> = [];

  const administrativePermissions = [
    IDENTITY_PERMISSION.ROLE_READ,
    IDENTITY_PERMISSION.ROLE_ASSIGN,
    IDENTITY_PERMISSION.ROLE_REVOKE,
  ];

  function assertTestEnvironment(): void {
    if (process.env.NODE_ENV !== 'test') {
      throw new Error('NODE_ENV must be test');
    }

    const databaseUrl = process.env.DATABASE_URL;

    if (!databaseUrl) {
      throw new Error('Test database URL required');
    }

    const url = new URL(databaseUrl);

    if (
      !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      url.pathname !== '/identity_test_db'
    ) {
      throw new Error('Unsafe integration test database');
    }

    if (process.env.OUTBOX_WORKER_ENABLED !== 'false') {
      throw new Error('Outbox worker must be disabled');
    }
  }

  async function createUser(
    roleCode: RoleCode,
  ): Promise<RoleManagementTestUser> {
    const user = await createRoleManagementTestUser(prisma, roleCode);

    createdUserIds.add(user.userId);

    return user;
  }

  function mutationInput(roleCode: RoleCode = RoleCode.CONTENT_MANAGER) {
    return {
      actor: {
        userId: actor.userId,

        sessionId: actor.sessionId,
      },

      targetUserId: target.userId,

      roleCode,
    };
  }

  async function authorize(input: StepUpTestInput, operation: StepUpOperation) {
    return createTestStepUpAuthorization(prisma, input, operation);
  }

  async function assignRole(input: StepUpTestInput) {
    return service.assignRole(
      await authorize(input, StepUpOperation.ASSIGN_ROLE),
    );
  }

  async function revokeRole(input: StepUpTestInput) {
    return service.revokeRole(
      await authorize(input, StepUpOperation.REVOKE_ROLE),
    );
  }

  async function readTargetSession() {
    return prisma.session.findUniqueOrThrow({
      where: {
        id: target.sessionId,
      },
    });
  }

  async function readAuditEvents() {
    return prisma.securityAuditEvent.findMany({
      where: {
        targetUserId: target.userId,
      },

      orderBy: {
        createdAt: 'asc',
      },
    });
  }

  beforeAll(async () => {
    assertTestEnvironment();

    module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,

          ignoreEnvFile: true,
        }),

        DatabaseModule,
      ],

      providers: [
        RoleManagementRepository,

        RoleManagementService,

        RoleSessionInvalidationService,

        SecurityAuditService,
      ],
    }).compile();

    await module.init();

    prisma = module.get(PrismaService);

    service = module.get(RoleManagementService);

    audit = module.get(SecurityAuditService);

    invalidation = module.get(RoleSessionInvalidationService);

    for (const roleCode of [RoleCode.ADMIN, RoleCode.SUPER_ADMIN]) {
      const grant = await grantTestRolePermissions(
        prisma,
        roleCode,
        administrativePermissions,
      );

      temporaryGrants.push(grant);
    }
  });

  beforeEach(async () => {
    actor = await createUser(RoleCode.ADMIN);

    target = await createUser(RoleCode.STUDENT);
  });

  afterEach(async () => {
    vi.restoreAllMocks();

    if (!prisma || createdUserIds.size === 0) {
      return;
    }

    const userIds = [...createdUserIds];

    await prisma.$transaction([
      prisma.stepUpChallenge.deleteMany({
        where: {
          OR: [
            { actorUserId: { in: userIds } },
            { targetUserId: { in: userIds } },
          ],
        },
      }),

      prisma.securityAuditEvent.deleteMany({
        where: {
          OR: [
            {
              targetUserId: {
                in: userIds,
              },
            },
            {
              actorUserId: {
                in: userIds,
              },
            },
          ],
        },
      }),

      prisma.user.deleteMany({
        where: {
          id: {
            in: userIds,
          },
        },
      }),
    ]);

    createdUserIds.clear();
  });

  afterAll(async () => {
    try {
      if (prisma) {
        for (const grant of temporaryGrants) {
          await prisma.rolePermission.deleteMany({
            where: {
              roleId: grant.roleId,

              permissionId: {
                in: grant.addedPermissionIds,
              },
            },
          });
        }
      }
    } finally {
      await module?.close();
    }
  });

  it('persists role assignment', async () => {
    const result = await assignRole(mutationInput());

    expect(result).toMatchObject({
      success: true,

      changed: true,

      revokedSessions: 1,
    });

    expect(
      await hasTestUserRole(prisma, target.userId, RoleCode.CONTENT_MANAGER),
    ).toBe(true);
  });

  it('persists role revocation', async () => {
    const result = await revokeRole(mutationInput(RoleCode.STUDENT));

    expect(result.changed).toBe(true);

    expect(await hasTestUserRole(prisma, target.userId, RoleCode.STUDENT)).toBe(
      false,
    );
  });

  it('revokes target sessions after assignment', async () => {
    await assignRole(mutationInput());

    const session = await readTargetSession();

    expect(session.status).toBe(SessionStatus.REVOKED);

    expect(session.revocationReason).toBe(
      SessionRevocationReason.SECURITY_POLICY,
    );

    expect(session.revokedAt).not.toBeNull();
  });

  it('revokes target sessions after role removal', async () => {
    await revokeRole(mutationInput(RoleCode.STUDENT));

    expect((await readTargetSession()).status).toBe(SessionStatus.REVOKED);
  });

  it('preserves actor sessions', async () => {
    await assignRole(mutationInput());

    const session = await prisma.session.findUniqueOrThrow({
      where: {
        id: actor.sessionId,
      },
    });

    expect(session.status).toBe(SessionStatus.ACTIVE);
  });

  it('preserves unrelated user sessions', async () => {
    const unrelated = await createUser(RoleCode.STUDENT);

    await assignRole(mutationInput());

    const session = await prisma.session.findUniqueOrThrow({
      where: {
        id: unrelated.sessionId,
      },
    });

    expect(session.status).toBe(SessionStatus.ACTIVE);
  });

  it('preserves sessions for duplicate assignments', async () => {
    const result = await assignRole(mutationInput(RoleCode.STUDENT));

    expect(result).toMatchObject({
      changed: false,

      revokedSessions: 0,
    });

    expect((await readTargetSession()).status).toBe(SessionStatus.ACTIVE);
  });

  it('preserves sessions when revoking an absent role', async () => {
    const result = await revokeRole(mutationInput());

    expect(result).toMatchObject({
      changed: false,

      revokedSessions: 0,
    });

    expect((await readTargetSession()).status).toBe(SessionStatus.ACTIVE);
  });

  it('persists a successful audit event', async () => {
    await assignRole(mutationInput());

    const events = await readAuditEvents();

    expect(events).toHaveLength(1);

    expect(events[0]).toMatchObject({
      action: SecurityAuditAction.ROLE_ASSIGNED,

      outcome: SecurityAuditOutcome.SUCCESS,

      actorUserId: actor.userId,

      actorSessionId: actor.sessionId,

      targetUserId: target.userId,

      roleCode: RoleCode.CONTENT_MANAGER,
    });
  });

  it('persists no-change audit events', async () => {
    await assignRole(mutationInput(RoleCode.STUDENT));

    const events = await readAuditEvents();

    expect(events).toHaveLength(1);

    expect(events[0].outcome).toBe(SecurityAuditOutcome.NO_CHANGE);
  });

  it('rejects ADMIN assigning SUPER_ADMIN', async () => {
    await expect(
      assignRole(mutationInput(RoleCode.SUPER_ADMIN)),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(await readAuditEvents()).toHaveLength(0);
  });

  it('rejects ADMIN assigning ADMIN', async () => {
    await expect(
      assignRole(mutationInput(RoleCode.ADMIN)),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects administrative self-modification', async () => {
    await expect(
      assignRole({
        ...mutationInput(),

        targetUserId: actor.userId,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects a revoked actor session', async () => {
    await prisma.session.update({
      where: {
        id: actor.sessionId,
      },

      data: {
        status: SessionStatus.REVOKED,

        revokedAt: new Date(),

        revocationReason: SessionRevocationReason.SECURITY_POLICY,
      },
    });

    await expect(assignRole(mutationInput())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects an expired actor session', async () => {
    await prisma.session.update({
      where: {
        id: actor.sessionId,
      },

      data: {
        authenticatedAt: new Date(Date.now() - 120_000),

        lastActivityAt: new Date(Date.now() - 120_000),

        expiresAt: new Date(Date.now() - 60_000),
      },
    });

    await expect(assignRole(mutationInput())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects suspended actors', async () => {
    await prisma.user.update({
      where: {
        id: actor.userId,
      },

      data: {
        status: UserStatus.SUSPENDED,
      },
    });

    await expect(assignRole(mutationInput())).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects actors after administrative role removal', async () => {
    await prisma.userRole.deleteMany({
      where: {
        userId: actor.userId,

        role: {
          code: RoleCode.ADMIN,
        },
      },
    });

    await expect(assignRole(mutationInput())).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('lists assigned target roles', async () => {
    const result = await service.listUserRoles({
      actor: {
        userId: actor.userId,

        sessionId: actor.sessionId,
      },

      targetUserId: target.userId,
    });

    expect(result.roles).toEqual([
      expect.objectContaining({
        code: RoleCode.STUDENT,
      }),
    ]);
  });

  it('serializes concurrent duplicate assignments', async () => {
    const results = await Promise.all([
      assignRole(mutationInput()),

      assignRole(mutationInput()),
    ]);

    expect(results.filter((result) => result.changed)).toHaveLength(1);

    expect(results.filter((result) => !result.changed)).toHaveLength(1);

    expect(
      results.reduce(
        (sum, result) => sum + result.revokedSessions,

        0,
      ),
    ).toBe(1);

    const events = await readAuditEvents();

    expect(events).toHaveLength(2);

    expect(events.map((event) => event.outcome).sort()).toEqual(
      [SecurityAuditOutcome.SUCCESS, SecurityAuditOutcome.NO_CHANGE].sort(),
    );
  });

  it('serializes concurrent duplicate revocations', async () => {
    const results = await Promise.all([
      revokeRole(mutationInput(RoleCode.STUDENT)),

      revokeRole(mutationInput(RoleCode.STUDENT)),
    ]);

    expect(results.filter((result) => result.changed)).toHaveLength(1);

    expect(results.filter((result) => !result.changed)).toHaveLength(1);

    expect(await hasTestUserRole(prisma, target.userId, RoleCode.STUDENT)).toBe(
      false,
    );
  });

  it('rolls back assignment and session invalidation when audit persistence fails', async () => {
    vi.spyOn(audit, 'recordRoleMutation').mockImplementationOnce(
      async (transaction, input) => {
        await transaction.securityAuditEvent.create({
          data: {
            action: input.action,

            outcome: input.outcome,

            actorType: 'USER',

            actorUserId: input.actorUserId,

            // Deliberately violates the audit
            // actor consistency CHECK constraint.
            actorSessionId: null,

            targetUserId: input.targetUserId,

            roleCode: input.roleCode,
          },
        });
      },
    );

    await expect(assignRole(mutationInput())).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );

    expect(
      await hasTestUserRole(prisma, target.userId, RoleCode.CONTENT_MANAGER),
    ).toBe(false);

    expect((await readTargetSession()).status).toBe(SessionStatus.ACTIVE);

    expect(await readAuditEvents()).toHaveLength(0);

    // A new request must succeed after rollback.
    await expect(assignRole(mutationInput())).resolves.toMatchObject({
      changed: true,

      revokedSessions: 1,
    });
  });

  it('rolls back role revocation when audit fails', async () => {
    vi.spyOn(audit, 'recordRoleMutation').mockRejectedValueOnce(
      new Error('Simulated audit failure'),
    );

    await expect(
      revokeRole(mutationInput(RoleCode.STUDENT)),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);

    expect(await hasTestUserRole(prisma, target.userId, RoleCode.STUDENT)).toBe(
      true,
    );

    expect((await readTargetSession()).status).toBe(SessionStatus.ACTIVE);
  });

  it('rolls back assignment when session invalidation fails', async () => {
    vi.spyOn(invalidation, 'invalidate').mockRejectedValueOnce(
      new Error('Simulated session invalidation failure'),
    );

    await expect(assignRole(mutationInput())).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );

    expect(
      await hasTestUserRole(prisma, target.userId, RoleCode.CONTENT_MANAGER),
    ).toBe(false);

    expect(await readAuditEvents()).toHaveLength(0);
  });

  it('allows only one of two competing SUPER_ADMIN revocations', async () => {
    const first = await createUser(RoleCode.SUPER_ADMIN);

    const second = await createUser(RoleCode.SUPER_ADMIN);

    const results = await Promise.allSettled([
      revokeRole({
        actor: {
          userId: first.userId,

          sessionId: first.sessionId,
        },

        targetUserId: second.userId,

        roleCode: RoleCode.SUPER_ADMIN,
      }),

      revokeRole({
        actor: {
          userId: second.userId,

          sessionId: second.sessionId,
        },

        targetUserId: first.userId,

        roleCode: RoleCode.SUPER_ADMIN,
      }),
    ]);

    const successful = results.filter(
      (result) => result.status === 'fulfilled',
    );

    const rejected = results.filter((result) => result.status === 'rejected');

    expect(successful).toHaveLength(1);

    expect(rejected).toHaveLength(1);

    if (rejected[0].status === 'rejected') {
      expect(rejected[0].reason).toBeInstanceOf(UnauthorizedException);
    }

    const remaining = await prisma.userRole.count({
      where: {
        userId: {
          in: [first.userId, second.userId],
        },

        role: {
          code: RoleCode.SUPER_ADMIN,
        },
      },
    });

    expect(remaining).toBe(1);
  });

  describe('Step-up authorization enforcement', () => {
    it('rejects a missing authorization', async () => {
      await expect(
        service.assignRole({
          ...mutationInput(),
          authorization: '',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(
        await hasTestUserRole(prisma, target.userId, RoleCode.CONTENT_MANAGER),
      ).toBe(false);
    });

    it('rejects an unknown authorization', async () => {
      await expect(
        service.assignRole({
          ...mutationInput(),
          authorization: 'a'.repeat(43),
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(await readAuditEvents()).toHaveLength(0);
    });

    it('rejects an expired authorization', async () => {
      const input = await createTestStepUpAuthorization(
        prisma,
        mutationInput(),
        StepUpOperation.ASSIGN_ROLE,
        { expired: true },
      );

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('rejects authorization for another target', async () => {
      const other = await createUser(RoleCode.STUDENT);

      const input = await authorize(
        mutationInput(),
        StepUpOperation.ASSIGN_ROLE,
      );

      await expect(
        service.assignRole({
          ...input,
          targetUserId: other.userId,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(
        await hasTestUserRole(prisma, other.userId, RoleCode.CONTENT_MANAGER),
      ).toBe(false);
    });

    it('rejects authorization for another role', async () => {
      const input = await authorize(
        mutationInput(),
        StepUpOperation.ASSIGN_ROLE,
      );

      await expect(
        service.assignRole({
          ...input,
          roleCode: RoleCode.CONTENT_REVIEWER,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('rejects authorization for another operation', async () => {
      const input = await authorize(
        mutationInput(RoleCode.STUDENT),
        StepUpOperation.ASSIGN_ROLE,
      );

      await expect(service.revokeRole(input)).rejects.toBeInstanceOf(
        ForbiddenException,
      );

      expect(
        await hasTestUserRole(prisma, target.userId, RoleCode.STUDENT),
      ).toBe(true);
    });

    it('allows only one concurrent use of an authorization', async () => {
      const input = await authorize(
        mutationInput(),
        StepUpOperation.ASSIGN_ROLE,
      );

      const results = await Promise.allSettled([
        service.assignRole(input),
        service.assignRole(input),
      ]);

      const successful = results.filter(
        (result) => result.status === 'fulfilled',
      );

      const rejected = results.filter((result) => result.status === 'rejected');

      expect(successful).toHaveLength(1);
      expect(rejected).toHaveLength(1);

      if (rejected[0]?.status === 'rejected') {
        expect(rejected[0].reason).toBeInstanceOf(ForbiddenException);
      }

      expect(await readAuditEvents()).toHaveLength(1);

      const consumed = await prisma.stepUpChallenge.count({
        where: {
          actorUserId: actor.userId,
          targetUserId: target.userId,
          status: StepUpChallengeStatus.CONSUMED,
          authorizationHash: null,
          consumedAt: { not: null },
        },
      });

      expect(consumed).toBe(1);
    });

    it('rolls back authorization consumption when auditing fails', async () => {
      const input = await authorize(
        mutationInput(),
        StepUpOperation.ASSIGN_ROLE,
      );

      const auditFailure = vi
        .spyOn(audit, 'recordRoleMutation')
        .mockRejectedValueOnce(new Error('Simulated audit failure'));

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );

      expect(
        await hasTestUserRole(prisma, target.userId, RoleCode.CONTENT_MANAGER),
      ).toBe(false);

      expect(await readAuditEvents()).toHaveLength(0);

      expect((await readTargetSession()).status).toBe(SessionStatus.ACTIVE);

      const verified = await prisma.stepUpChallenge.count({
        where: {
          actorUserId: actor.userId,
          targetUserId: target.userId,
          status: StepUpChallengeStatus.VERIFIED,
          consumedAt: null,
        },
      });

      expect(verified).toBe(1);

      auditFailure.mockRestore();

      await expect(service.assignRole(input)).resolves.toMatchObject({
        success: true,
        changed: true,
      });
    });
  });
});
