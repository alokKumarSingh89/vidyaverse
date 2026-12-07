import { randomUUID } from 'node:crypto';

import { ConflictException, ServiceUnavailableException } from '@nestjs/common';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ClientType,
  RoleCode,
  UserStatus,
  SessionStatus,
  SessionRevocationReason,
  SecurityAuditAction,
  SecurityAuditActorType,
  SecurityAuditOutcome,
} from '../src/generated/prisma/enums.js';

import type { PrismaClient } from '../src/generated/prisma/client.js';

import type { PrismaService } from '../src/modules/database/prisma.service.js';

import { SecurityAuditService } from '../src/modules/security-audit/services/security-audit.service.js';

import { SuperAdminProvisioningService } from '../src/modules/authorization/services/super-admin-provisioning.service.js';

import { seedAuthorization } from '../prisma/seed/authorization.seed.js';

import {
  createIsolatedPostgresSchema,
  type IsolatedPostgresSchema,
} from './helpers/isolated-postgres-schema.js';

describe('SUPER_ADMIN provisioning PostgreSQL integration', () => {
  let fixture: IsolatedPostgresSchema | undefined;

  let prisma: PrismaClient;

  let audit: SecurityAuditService;

  let service: SuperAdminProvisioningService;

  async function createUser() {
    const id = randomUUID();

    return prisma.user.create({
      data: {
        id,

        email: `${id}@example.test`,

        displayName: 'Provisioning Test User',

        status: UserStatus.ACTIVE,

        emailVerifiedAt: new Date(),

        credential: {
          create: {
            passwordHash: 'integration-test-placeholder',
          },
        },
      },
    });
  }

  async function createSession(userId: string) {
    const device = await prisma.device.create({
      data: {
        userId,

        clientId: randomUUID(),

        clientType: ClientType.WEB,
      },
    });

    return prisma.session.create({
      data: {
        userId,

        deviceId: device.id,

        expiresAt: new Date(Date.now() + 3_600_000),

        absoluteExpiresAt: new Date(Date.now() + 86_400_000),
      },
    });
  }

  async function countSuperAdmins() {
    return prisma.userRole.count({
      where: {
        role: {
          code: RoleCode.SUPER_ADMIN,
        },
      },
    });
  }

  beforeEach(async () => {
    fixture = await createIsolatedPostgresSchema();

    prisma = fixture.prisma;

    await seedAuthorization(prisma);

    audit = new SecurityAuditService();

    service = new SuperAdminProvisioningService(
      prisma as PrismaService,

      audit,
    );
  }, 150_000);

  afterEach(async () => {
    vi.restoreAllMocks();

    await fixture?.dispose();

    fixture = undefined;
  }, 30_000);

  it('persists the first SUPER_ADMIN assignment', async () => {
    const user = await createUser();

    const result = await service.provision({
      userId: user.id,
    });

    expect(result.changed).toBe(true);

    expect(await countSuperAdmins()).toBe(1);

    expect(await prisma.superAdminBootstrapState.count()).toBe(1);
  });

  it('persists the system audit event', async () => {
    const user = await createUser();

    await service.provision({
      userId: user.id,
    });

    const events = await prisma.securityAuditEvent.findMany();

    expect(events).toHaveLength(1);

    expect(events[0]).toMatchObject({
      action: SecurityAuditAction.SUPER_ADMIN_PROVISIONED,

      outcome: SecurityAuditOutcome.SUCCESS,

      actorType: SecurityAuditActorType.SYSTEM,

      actorUserId: null,

      actorSessionId: null,

      targetUserId: user.id,

      roleCode: RoleCode.SUPER_ADMIN,
    });
  });

  it('revokes existing sessions', async () => {
    const user = await createUser();

    const session = await createSession(user.id);

    const result = await service.provision({
      userId: user.id,
    });

    expect(result.revokedSessions).toBe(1);

    const persisted = await prisma.session.findUniqueOrThrow({
      where: {
        id: session.id,
      },
    });

    expect(persisted).toMatchObject({
      status: SessionStatus.REVOKED,

      revocationReason: SessionRevocationReason.SECURITY_POLICY,
    });

    expect(persisted.revokedAt).toBeInstanceOf(Date);
  });

  it('preserves unrelated user sessions', async () => {
    const user = await createUser();

    const other = await createUser();

    const session = await createSession(other.id);

    await service.provision({
      userId: user.id,
    });

    const persisted = await prisma.session.findUniqueOrThrow({
      where: {
        id: session.id,
      },
    });

    expect(persisted.status).toBe(SessionStatus.ACTIVE);
  });

  it('supports idempotent provisioning', async () => {
    const user = await createUser();

    await service.provision({
      userId: user.id,
    });

    await expect(
      service.provision({
        userId: user.id,
      }),
    ).resolves.toMatchObject({
      changed: false,

      revokedSessions: 0,
    });

    expect(await prisma.securityAuditEvent.count()).toBe(1);
  });

  it('rejects a second administrator bootstrap', async () => {
    const first = await createUser();

    const second = await createUser();

    await service.provision({
      userId: first.id,
    });

    await expect(
      service.provision({
        userId: second.id,
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(await countSuperAdmins()).toBe(1);
  });

  it('allows only one concurrent bootstrap', async () => {
    const first = await createUser();

    const second = await createUser();

    const results = await Promise.allSettled([
      service.provision({
        userId: first.id,
      }),

      service.provision({
        userId: second.id,
      }),
    ]);

    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);

    const rejected = results.find((result) => result.status === 'rejected');

    expect(rejected).toMatchObject({
      status: 'rejected',

      reason: expect.any(ConflictException),
    });

    expect(await countSuperAdmins()).toBe(1);
  });

  it('handles concurrent duplicate requests', async () => {
    const user = await createUser();

    const results = await Promise.all([
      service.provision({
        userId: user.id,
      }),

      service.provision({
        userId: user.id,
      }),
    ]);

    expect(results.filter((result) => result.changed)).toHaveLength(1);

    expect(await prisma.securityAuditEvent.count()).toBe(1);

    expect(await prisma.superAdminBootstrapState.count()).toBe(1);
  });

  it('rolls back bootstrap and session changes when audit fails', async () => {
    const user = await createUser();

    const session = await createSession(user.id);

    const original = audit.recordSuperAdminProvisioning.bind(audit);

    vi.spyOn(audit, 'recordSuperAdminProvisioning').mockImplementationOnce(
      async (tx, input) => {
        await original(tx, input);

        throw new Error('Simulated post-audit failure');
      },
    );

    await expect(
      service.provision({
        userId: user.id,
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);

    expect(await countSuperAdmins()).toBe(0);

    expect(await prisma.securityAuditEvent.count()).toBe(0);

    expect(await prisma.superAdminBootstrapState.count()).toBe(0);

    const persisted = await prisma.session.findUniqueOrThrow({
      where: {
        id: session.id,
      },
    });

    expect(persisted.status).toBe(SessionStatus.ACTIVE);

    expect(persisted.revokedAt).toBeNull();

    // Verify that a rolled-back bootstrap can be retried.
    await expect(
      service.provision({
        userId: user.id,
      }),
    ).resolves.toMatchObject({
      changed: true,
    });
  });

  it('prevents repeated bootstrap after role removal', async () => {
    const first = await createUser();

    const second = await createUser();

    await service.provision({
      userId: first.id,
    });

    await prisma.userRole.deleteMany({
      where: {
        userId: first.id,

        role: {
          code: RoleCode.SUPER_ADMIN,
        },
      },
    });

    await expect(
      service.provision({
        userId: second.id,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('preserves bootstrap protection after audit deletion', async () => {
    const first = await createUser();

    const second = await createUser();

    await service.provision({
      userId: first.id,
    });

    await prisma.userRole.deleteMany({
      where: {
        userId: first.id,
      },
    });

    await prisma.securityAuditEvent.deleteMany({
      where: {
        action: SecurityAuditAction.SUPER_ADMIN_PROVISIONED,
      },
    });

    expect(await countSuperAdmins()).toBe(0);

    expect(await prisma.securityAuditEvent.count()).toBe(0);

    expect(await prisma.superAdminBootstrapState.count()).toBe(1);

    await expect(
      service.provision({
        userId: second.id,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('prevents deleting bootstrap state', async () => {
    const user = await createUser();

    await service.provision({
      userId: user.id,
    });

    await expect(
      prisma.superAdminBootstrapState.delete({
        where: {
          id: 1,
        },
      }),
    ).rejects.toThrow();

    expect(await prisma.superAdminBootstrapState.count()).toBe(1);
  });

  it('prevents updating bootstrap state', async () => {
    const user = await createUser();

    await service.provision({
      userId: user.id,
    });

    await expect(
      prisma.superAdminBootstrapState.update({
        where: {
          id: 1,
        },

        data: {
          provisionedAt: new Date(),
        },
      }),
    ).rejects.toThrow();
  });

  it('prevents truncating bootstrap state', async () => {
    const user = await createUser();

    await service.provision({
      userId: user.id,
    });

    await expect(
      prisma.$executeRaw`
        TRUNCATE TABLE super_admin_bootstrap_state
      `,
    ).rejects.toThrow();

    expect(await prisma.superAdminBootstrapState.count()).toBe(1);
  });

  it('rejects duplicate provisioning audit events at database level', async () => {
    const user = await createUser();

    await service.provision({
      userId: user.id,
    });

    await expect(
      prisma.securityAuditEvent.create({
        data: {
          action: SecurityAuditAction.SUPER_ADMIN_PROVISIONED,

          outcome: SecurityAuditOutcome.SUCCESS,

          actorType: SecurityAuditActorType.SYSTEM,

          actorUserId: null,

          actorSessionId: null,

          targetUserId: user.id,

          roleCode: RoleCode.SUPER_ADMIN,
        },
      }),
    ).rejects.toThrow();

    expect(await prisma.securityAuditEvent.count()).toBe(1);
  });
});
