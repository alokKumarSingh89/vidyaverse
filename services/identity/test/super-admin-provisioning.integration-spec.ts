import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';

import { ConflictException, ServiceUnavailableException } from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  RoleCode,
  UserStatus,
  ClientType,
  SessionStatus,
  SessionRevocationReason,
  SecurityAuditAction,
  SecurityAuditActorType,
  SecurityAuditOutcome,
} from '../src/generated/prisma/enums.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { SecurityAuditService } from '../src/modules/security-audit/services/security-audit.service.js';

import { SuperAdminProvisioningService } from '../src/modules/authorization/services/super-admin-provisioning.service.js';

import { seedAuthorization } from '../prisma/seed/authorization.seed.js';

interface DatabaseConnectionInformation {
  schema: string;
  searchPath: string;
  database: string;
}

describe('SUPER_ADMIN provisioning PostgreSQL integration', () => {
  const schema = `bootstrap_${randomUUID().replaceAll('-', '')}`;

  let prisma: PrismaService;

  let cleanupPrisma: PrismaService;

  let service: SuperAdminProvisioningService;

  let audit: SecurityAuditService;

  function createPrisma(databaseUrl: string): PrismaService {
    return new PrismaService(
      new ConfigService({
        DATABASE_URL: databaseUrl,

        DATABASE_POOL_MAX: 5,

        DATABASE_POOL_IDLE_TIMEOUT_MS: 1000,

        DATABASE_CONNECTION_TIMEOUT_MS: 5000,

        DATABASE_QUERY_TIMEOUT_MS: 10000,
      }),
    );
  }

  function assertTestEnvironment(): URL {
    if (process.env.NODE_ENV !== 'test') {
      throw new Error('NODE_ENV must be test');
    }

    const databaseUrl = process.env.DATABASE_URL;

    if (!databaseUrl) {
      throw new Error('Test DATABASE_URL is required');
    }

    const url = new URL(databaseUrl);

    if (
      !['postgresql:', 'postgres:'].includes(url.protocol) ||
      !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      url.pathname !== '/identity_test_db'
    ) {
      throw new Error('Unsafe PostgreSQL test configuration');
    }

    return url;
  }

  function assertGeneratedSchema(): void {
    if (!/^bootstrap_[a-f0-9]{32}$/.test(schema)) {
      throw new Error('Invalid isolated bootstrap schema');
    }
  }

  async function assertSchemaIsolation(): Promise<void> {
    assertGeneratedSchema();

    const connections = await prisma.$queryRaw<DatabaseConnectionInformation[]>`
        SELECT
          current_schema() AS schema,
          current_setting('search_path') AS "searchPath",
          current_database() AS database
      `;

    const connection = connections[0];

    if (
      connection?.schema !== schema ||
      connection?.database !== 'identity_test_db' ||
      connection?.searchPath !== schema
    ) {
      throw new Error(
        [
          'Prisma adapter schema isolation failed',

          `Expected schema: ${schema}`,

          `Actual schema: ${connection?.schema}`,

          `Search path: ${connection?.searchPath}`,

          `Database: ${connection?.database}`,

          'Refusing to execute operations against a non-isolated schema',
        ].join('\n'),
      );
    }
  }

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

  async function countSuperAdmins(): Promise<number> {
    return prisma.userRole.count({
      where: {
        role: {
          code: RoleCode.SUPER_ADMIN,
        },
      },
    });
  }

  beforeAll(async () => {
    const url = assertTestEnvironment();

    assertGeneratedSchema();

    // Dedicated connection for schema cleanup.
    const cleanupUrl = new URL(url.toString());

    cleanupUrl.searchParams.set('schema', 'public');

    cleanupPrisma = createPrisma(cleanupUrl.toString());

    await cleanupPrisma.$connect();

    // Dedicated schema for provisioning tests.
    const isolatedUrl = new URL(url.toString());

    isolatedUrl.searchParams.set('schema', schema);

    // Apply existing migrations to the isolated schema.
    execFileSync(
      'pnpm',

      ['exec', 'prisma', 'migrate', 'deploy'],

      {
        env: {
          ...process.env,

          DATABASE_URL: isolatedUrl.toString(),
        },

        stdio: 'pipe',

        timeout: 120_000,
      },
    );

    prisma = createPrisma(isolatedUrl.toString());

    await prisma.$connect();

    // Verify schema isolation before inserting any data.
    await assertSchemaIsolation();

    await seedAuthorization(prisma);

    audit = new SecurityAuditService();

    service = new SuperAdminProvisioningService(
      prisma,

      audit,
    );
  }, 120_000);

  beforeEach(async () => {
    vi.restoreAllMocks();

    // Verify isolation before deleting test data.
    await assertSchemaIsolation();

    await prisma.$transaction(async (tx) => {
      const connections = await tx.$queryRaw<DatabaseConnectionInformation[]>`
            SELECT
              current_schema() AS schema,
              current_setting('search_path') AS "searchPath",
              current_database() AS database
          `;

      const connection = connections[0];

      if (
        connection?.schema !== schema ||
        connection?.database !== 'identity_test_db' ||
        connection?.searchPath !== schema
      ) {
        throw new Error('Refusing to reset non-isolated database schema');
      }

      await tx.securityAuditEvent.deleteMany();

      await tx.user.deleteMany();
    });
  });

  afterAll(async () => {
    vi.restoreAllMocks();

    try {
      if (prisma) {
        await prisma.$disconnect();
      }
    } finally {
      if (cleanupPrisma) {
        try {
          assertGeneratedSchema();

          const databases = await cleanupPrisma.$queryRaw<
            Array<{
              database: string;
            }>
          >`
              SELECT
                current_database() AS database
            `;

          if (databases[0]?.database !== 'identity_test_db') {
            throw new Error('Refusing to drop schema outside test database');
          }

          // Only the generated temporary schema
          // is eligible for removal.
          await cleanupPrisma.$executeRawUnsafe(
            `DROP SCHEMA IF EXISTS "${schema}" CASCADE`,
          );
        } finally {
          await cleanupPrisma.$disconnect();
        }
      }
    }
  });

  it('persists the first SUPER_ADMIN assignment', async () => {
    const user = await createUser();

    const result = await service.provision({
      userId: user.id,
    });

    expect(result).toEqual({
      success: true,

      userId: user.id,

      changed: true,

      revokedSessions: 0,
    });

    expect(await countSuperAdmins()).toBe(1);

    const assignment = await prisma.userRole.findFirst({
      where: {
        userId: user.id,

        role: {
          code: RoleCode.SUPER_ADMIN,
        },
      },

      select: {
        userId: true,

        role: {
          select: {
            code: true,
          },
        },
      },
    });

    expect(assignment).toEqual({
      userId: user.id,

      role: {
        code: RoleCode.SUPER_ADMIN,
      },
    });
  });

  it('persists the system audit event', async () => {
    const user = await createUser();

    await service.provision({
      userId: user.id,
    });

    const events = await prisma.securityAuditEvent.findMany({
      where: {
        targetUserId: user.id,
      },
    });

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

    expect(events[0]?.createdAt).toBeInstanceOf(Date);
  });

  it('revokes existing sessions atomically', async () => {
    const user = await createUser();

    const session = await createSession(user.id);

    const result = await service.provision({
      userId: user.id,
    });

    expect(result.revokedSessions).toBe(1);

    const persistedSession = await prisma.session.findUniqueOrThrow({
      where: {
        id: session.id,
      },
    });

    expect(persistedSession).toMatchObject({
      status: SessionStatus.REVOKED,

      revocationReason: SessionRevocationReason.SECURITY_POLICY,
    });

    expect(persistedSession.revokedAt).toBeInstanceOf(Date);
  });

  it('does not revoke another user session', async () => {
    const user = await createUser();

    const otherUser = await createUser();

    const otherSession = await createSession(otherUser.id);

    await service.provision({
      userId: user.id,
    });

    const persistedSession = await prisma.session.findUniqueOrThrow({
      where: {
        id: otherSession.id,
      },
    });

    expect(persistedSession.status).toBe(SessionStatus.ACTIVE);

    expect(persistedSession.revokedAt).toBeNull();
  });

  it('does not duplicate provisioning audit events', async () => {
    const user = await createUser();

    const firstResult = await service.provision({
      userId: user.id,
    });

    expect(firstResult.changed).toBe(true);

    const secondResult = await service.provision({
      userId: user.id,
    });

    expect(secondResult).toEqual({
      success: true,

      userId: user.id,

      changed: false,

      revokedSessions: 0,
    });

    expect(await countSuperAdmins()).toBe(1);

    expect(
      await prisma.securityAuditEvent.count({
        where: {
          action: SecurityAuditAction.SUPER_ADMIN_PROVISIONED,

          targetUserId: user.id,
        },
      }),
    ).toBe(1);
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

    expect(await prisma.securityAuditEvent.count()).toBe(1);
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

    const successfulResults = results.filter(
      (result) => result.status === 'fulfilled',
    );

    const rejectedResults = results.filter(
      (result) => result.status === 'rejected',
    );

    expect(successfulResults).toHaveLength(1);

    expect(rejectedResults).toHaveLength(1);

    expect(rejectedResults[0]?.reason).toBeInstanceOf(ConflictException);

    expect(await countSuperAdmins()).toBe(1);

    expect(await prisma.securityAuditEvent.count()).toBe(1);
  });

  it('handles concurrent duplicate provisioning', async () => {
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

    expect(results.filter((result) => !result.changed)).toHaveLength(1);

    expect(await countSuperAdmins()).toBe(1);

    expect(await prisma.securityAuditEvent.count()).toBe(1);
  });

  it('rolls back assignment and session revocation when audit fails', async () => {
    const user = await createUser();

    const session = await createSession(user.id);

    vi.spyOn(
      audit,

      'recordSuperAdminProvisioning',
    ).mockRejectedValueOnce(new Error('Simulated audit failure'));

    await expect(
      service.provision({
        userId: user.id,
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);

    expect(await countSuperAdmins()).toBe(0);

    expect(await prisma.securityAuditEvent.count()).toBe(0);

    const persistedSession = await prisma.session.findUniqueOrThrow({
      where: {
        id: session.id,
      },
    });

    expect(persistedSession.status).toBe(SessionStatus.ACTIVE);

    expect(persistedSession.revokedAt).toBeNull();

    expect(persistedSession.revocationReason).toBeNull();

    // Retry after the temporary audit failure.
    const retryResult = await service.provision({
      userId: user.id,
    });

    expect(retryResult).toEqual({
      success: true,

      userId: user.id,

      changed: true,

      revokedSessions: 1,
    });

    expect(await countSuperAdmins()).toBe(1);

    expect(await prisma.securityAuditEvent.count()).toBe(1);
  });

  it('prevents repeated bootstrap after assignment removal', async () => {
    const first = await createUser();

    const second = await createUser();

    await service.provision({
      userId: first.id,
    });

    // Simulate out-of-band database modification.
    // This is not an application revocation path.
    await prisma.userRole.deleteMany({
      where: {
        userId: first.id,

        role: {
          code: RoleCode.SUPER_ADMIN,
        },
      },
    });

    expect(await countSuperAdmins()).toBe(0);

    expect(
      await prisma.securityAuditEvent.count({
        where: {
          action: SecurityAuditAction.SUPER_ADMIN_PROVISIONED,
        },
      }),
    ).toBe(1);

    await expect(
      service.provision({
        userId: second.id,
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(await countSuperAdmins()).toBe(0);

    expect(await prisma.securityAuditEvent.count()).toBe(1);
  });
});
