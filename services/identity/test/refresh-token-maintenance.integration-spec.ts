import { randomUUID } from 'node:crypto';

import { ConfigModule } from '@nestjs/config';

import { Test, type TestingModule } from '@nestjs/testing';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import {
  ClientType,
  RefreshTokenFamilyStatus,
  RefreshTokenRevocationReason,
  SessionStatus,
  UserStatus,
} from '../src/generated/prisma/enums.js';

import { DatabaseModule } from '../src/modules/database/database.module.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { SessionModule } from '../src/modules/session/session.module.js';

import { SessionService } from '../src/modules/session/services/session.service.js';

import { SessionRevocationService } from '../src/modules/session/services/session-revocation.service.js';

import { RefreshTokenModule } from '../src/modules/refresh-token/refresh-token.module.js';

import { RefreshTokenIssuanceService } from '../src/modules/refresh-token/services/refresh-token-issuance.service.js';

import { RefreshTokenRotationService } from '../src/modules/refresh-token/services/refresh-token-rotation.service.js';

import { RefreshTokenMaintenanceService } from '../src/modules/refresh-token/services/refresh-token-maintenance.service.js';

import { InvalidRefreshTokenError } from '../src/modules/refresh-token/errors/invalid-refresh-token.error.js';

import { hashRefreshToken } from '../src/modules/refresh-token/utils/refresh-token.util.js';

describe('Refresh token maintenance integration', () => {
  let moduleRef: TestingModule;

  let prisma: PrismaService;

  let sessions: SessionService;

  let revocation: SessionRevocationService;

  let issuance: RefreshTokenIssuanceService;

  let rotation: RefreshTokenRotationService;

  let maintenance: RefreshTokenMaintenanceService;

  const createdUserIds: string[] = [];

  beforeAll(async () => {
    const databaseUrl = new URL(process.env.DATABASE_URL ?? '');

    if (
      process.env.NODE_ENV !== 'test' ||
      !['localhost', '127.0.0.1'].includes(databaseUrl.hostname) ||
      databaseUrl.pathname !== '/identity_test_db' ||
      process.env.OUTBOX_WORKER_ENABLED !== 'false'
    ) {
      throw new Error(
        'Refresh token maintenance requires an isolated test database',
      );
    }

    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,

          ignoreEnvFile: true,
        }),

        DatabaseModule,

        SessionModule,

        RefreshTokenModule,
      ],
    }).compile();

    await moduleRef.init();

    prisma = moduleRef.get(PrismaService);

    sessions = moduleRef.get(SessionService);

    revocation = moduleRef.get(SessionRevocationService);

    issuance = moduleRef.get(RefreshTokenIssuanceService);

    rotation = moduleRef.get(RefreshTokenRotationService);

    maintenance = moduleRef.get(RefreshTokenMaintenanceService);
  });

  afterEach(async () => {
    if (prisma && createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: {
          id: {
            in: createdUserIds,
          },
        },
      });

      createdUserIds.length = 0;
    }
  });

  afterAll(async () => {
    await moduleRef?.close();
  });

  async function createFixture() {
    const user = await prisma.user.create({
      data: {
        email: `maintenance-${randomUUID()}@example.test`,

        displayName: 'Refresh Maintenance User',

        status: UserStatus.ACTIVE,

        emailVerifiedAt: new Date(),
      },
    });

    createdUserIds.push(user.id);

    const { session, device } = await sessions.createSession({
      userId: user.id,

      clientId: randomUUID(),

      clientType: ClientType.WEB,
    });

    const issued = await issuance.issueInitialToken({
      userId: user.id,

      sessionId: session.id,
    });

    const family = await prisma.refreshTokenFamily.findUniqueOrThrow({
      where: {
        sessionId: session.id,
      },
    });

    return {
      user,

      session,

      device,

      issued,

      family,
    };
  }

  type Fixture = Awaited<ReturnType<typeof createFixture>>;

  async function getFamily(familyId: string) {
    return prisma.refreshTokenFamily.findUniqueOrThrow({
      where: {
        id: familyId,
      },
    });
  }

  async function revokeFixture(fixture: Fixture) {
    await revocation.revokeSession({
      userId: fixture.user.id,

      sessionId: fixture.session.id,
    });
  }

  async function ageTerminalFamily(
    familyId: string,

    days: number,
  ) {
    await prisma.$executeRaw`
      UPDATE refresh_token_families
      SET updated_at =
        statement_timestamp()
        - (${days}::integer * INTERVAL '1 day')
      WHERE id = ${familyId}::uuid
        AND status <> 'ACTIVE'
    `;
  }

  it('preserves active families', async () => {
    const fixture = await createFixture();

    await maintenance.run();

    const family = await getFamily(fixture.family.id);

    expect(family.status).toBe(RefreshTokenFamilyStatus.ACTIVE);
  });

  it('synchronizes revoked sessions', async () => {
    const fixture = await createFixture();

    await revokeFixture(fixture);

    await maintenance.run();

    const family = await getFamily(fixture.family.id);

    expect(family.status).toBe(RefreshTokenFamilyStatus.REVOKED);

    expect(family.revocationReason).toBe(
      RefreshTokenRevocationReason.USER_LOGOUT,
    );

    expect(family.revokedAt).not.toBeNull();
  });

  it('revokes the current token of a revoked session', async () => {
    const fixture = await createFixture();

    await revokeFixture(fixture);

    await maintenance.run();

    const token = await prisma.refreshToken.findUniqueOrThrow({
      where: {
        tokenHash: hashRefreshToken(fixture.issued.refreshToken),
      },
    });

    expect(token.revokedAt).not.toBeNull();
  });

  it('synchronizes logout-all revocation', async () => {
    const fixture = await createFixture();

    await revocation.revokeAllSessions(fixture.user.id);

    await maintenance.run();

    const family = await getFamily(fixture.family.id);

    expect(family.revocationReason).toBe(
      RefreshTokenRevocationReason.USER_LOGOUT_ALL,
    );
  });

  it('synchronizes revoked devices', async () => {
    const fixture = await createFixture();

    await revocation.revokeDevice({
      userId: fixture.user.id,

      deviceId: fixture.device.id,
    });

    await maintenance.run();

    const family = await getFamily(fixture.family.id);

    expect(family.status).toBe(RefreshTokenFamilyStatus.REVOKED);

    expect(family.revocationReason).toBe(
      RefreshTokenRevocationReason.DEVICE_REMOVED,
    );
  });

  it('synchronizes expired sessions', async () => {
    const fixture = await createFixture();

    await prisma.$executeRaw`
      UPDATE sessions
      SET
        authenticated_at =
          statement_timestamp() - INTERVAL '10 days',

        last_activity_at =
          statement_timestamp() - INTERVAL '8 days',

        expires_at =
          statement_timestamp() - INTERVAL '1 day',

        status = 'EXPIRED',

        updated_at = clock_timestamp()

      WHERE id = ${fixture.session.id}::uuid
    `;

    await maintenance.run();

    const family = await getFamily(fixture.family.id);

    expect(family.status).toBe(RefreshTokenFamilyStatus.EXPIRED);

    expect(family.revokedAt).toBeNull();

    expect(family.revocationReason).toBeNull();
  });

  it('expires families beyond their absolute lifetime', async () => {
    const fixture = await createFixture();

    await prisma.$executeRaw`
      UPDATE refresh_token_families
      SET
        created_at =
          statement_timestamp() - INTERVAL '31 days',

        expires_at =
          statement_timestamp() - INTERVAL '1 day'

      WHERE id = ${fixture.family.id}::uuid
    `;

    await maintenance.run();

    const family = await getFamily(fixture.family.id);

    expect(family.status).toBe(RefreshTokenFamilyStatus.EXPIRED);
  });

  it('preserves consumed tokens in active families', async () => {
    const fixture = await createFixture();

    await rotation.rotate({
      refreshToken: fixture.issued.refreshToken,
    });

    await maintenance.run();

    const consumed = await prisma.refreshToken.findUniqueOrThrow({
      where: {
        tokenHash: hashRefreshToken(fixture.issued.refreshToken),
      },
    });

    expect(consumed.consumedAt).not.toBeNull();

    expect(consumed.revokedAt).toBeNull();
  });

  it('preserves replay detection after maintenance', async () => {
    const fixture = await createFixture();

    await rotation.rotate({
      refreshToken: fixture.issued.refreshToken,
    });

    await maintenance.run();

    await expect(
      rotation.rotate({
        refreshToken: fixture.issued.refreshToken,
      }),
    ).rejects.toThrow(InvalidRefreshTokenError);

    const family = await getFamily(fixture.family.id);

    expect(family.status).toBe(RefreshTokenFamilyStatus.COMPROMISED);
  });

  it('does not overwrite compromised family state', async () => {
    const fixture = await createFixture();

    await rotation.rotate({
      refreshToken: fixture.issued.refreshToken,
    });

    await expect(
      rotation.rotate({
        refreshToken: fixture.issued.refreshToken,
      }),
    ).rejects.toThrow(InvalidRefreshTokenError);

    const previous = await getFamily(fixture.family.id);

    await maintenance.run();

    const current = await getFamily(fixture.family.id);

    expect(current.status).toBe(RefreshTokenFamilyStatus.COMPROMISED);

    expect(current.compromisedAt).toEqual(previous.compromisedAt);

    expect(current.updatedAt).toEqual(previous.updatedAt);
  });

  it('retains recently revoked families', async () => {
    const fixture = await createFixture();

    await revokeFixture(fixture);

    await maintenance.run();

    await ageTerminalFamily(
      fixture.family.id,

      29,
    );

    await maintenance.run();

    expect(
      await prisma.refreshTokenFamily.findUnique({
        where: {
          id: fixture.family.id,
        },
      }),
    ).not.toBeNull();
  });

  it('deletes terminal families beyond retention', async () => {
    const fixture = await createFixture();

    await revokeFixture(fixture);

    await maintenance.run();

    await ageTerminalFamily(
      fixture.family.id,

      31,
    );

    await maintenance.run();

    expect(
      await prisma.refreshTokenFamily.findUnique({
        where: {
          id: fixture.family.id,
        },
      }),
    ).toBeNull();
  });

  it('cascades deletion to historical refresh tokens', async () => {
    const fixture = await createFixture();

    await rotation.rotate({
      refreshToken: fixture.issued.refreshToken,
    });

    await revokeFixture(fixture);

    await maintenance.run();

    await ageTerminalFamily(
      fixture.family.id,

      31,
    );

    await maintenance.run();

    expect(
      await prisma.refreshToken.count({
        where: {
          familyId: fixture.family.id,
        },
      }),
    ).toBe(0);
  });

  it('does not delete the associated session', async () => {
    const fixture = await createFixture();

    await revokeFixture(fixture);

    await maintenance.run();

    await ageTerminalFamily(
      fixture.family.id,

      31,
    );

    await maintenance.run();

    const session = await prisma.session.findUniqueOrThrow({
      where: {
        id: fixture.session.id,
      },
    });

    expect(session.status).toBe(SessionStatus.REVOKED);
  });

  it('never deletes active families based only on age', async () => {
    const fixture = await createFixture();

    await prisma.$executeRaw`
      UPDATE refresh_token_families
      SET updated_at =
        statement_timestamp() - INTERVAL '31 days'
      WHERE id = ${fixture.family.id}::uuid
    `;

    await maintenance.run();

    const family = await getFamily(fixture.family.id);

    expect(family.status).toBe(RefreshTokenFamilyStatus.ACTIVE);
  });

  it('processes records in bounded batches', async () => {
    const fixtures = [];

    for (let index = 0; index < 3; index++) {
      const fixture = await createFixture();

      await revokeFixture(fixture);

      fixtures.push(fixture);
    }

    const result = await maintenance.run({
      batchSize: 1,

      maximumBatches: 100,
    });

    expect(result.synchronizedFamilies).toBeGreaterThanOrEqual(3);

    for (const fixture of fixtures) {
      const family = await getFamily(fixture.family.id);

      expect(family.status).toBe(RefreshTokenFamilyStatus.REVOKED);
    }
  });

  it('supports concurrent maintenance workers', async () => {
    const fixture = await createFixture();

    await revokeFixture(fixture);

    await Promise.all([maintenance.run(), maintenance.run()]);

    const family = await getFamily(fixture.family.id);

    expect(family.status).toBe(RefreshTokenFamilyStatus.REVOKED);
  });

  it('is idempotent after synchronization', async () => {
    const fixture = await createFixture();

    await revokeFixture(fixture);

    await maintenance.run();

    const previous = await getFamily(fixture.family.id);

    await maintenance.run();

    const current = await getFamily(fixture.family.id);

    expect(current.updatedAt).toEqual(previous.updatedAt);

    expect(current.revokedAt).toEqual(previous.revokedAt);
  });

  it('rejects refresh immediately after session revocation', async () => {
    const fixture = await createFixture();

    await revokeFixture(fixture);

    // Maintenance has not run yet.

    await expect(
      rotation.rotate({
        refreshToken: fixture.issued.refreshToken,
      }),
    ).rejects.toThrow(InvalidRefreshTokenError);
  });
});
