import { randomUUID } from 'node:crypto';

import { ConfigModule } from '@nestjs/config';

import { Test, type TestingModule } from '@nestjs/testing';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import {
  ClientType,
  RefreshTokenFamilyStatus,
  RefreshTokenRevocationReason,
  UserStatus,
} from '../src/generated/prisma/enums.js';

import { DatabaseModule } from '../src/modules/database/database.module.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { SessionModule } from '../src/modules/session/session.module.js';

import { SessionService } from '../src/modules/session/services/session.service.js';

import { generateRefreshToken } from '../src/modules/refresh-token/utils/refresh-token.util.js';

describe('Refresh token database schema', () => {
  let moduleRef: TestingModule;

  let prisma: PrismaService;

  let sessions: SessionService;

  const createdUserIds: string[] = [];

  beforeAll(async () => {
    const databaseUrl = new URL(process.env.DATABASE_URL ?? '');

    if (
      process.env.NODE_ENV !== 'test' ||
      !['localhost', '127.0.0.1'].includes(databaseUrl.hostname) ||
      databaseUrl.pathname !== '/identity_test_db' ||
      process.env.OUTBOX_WORKER_ENABLED !== 'false'
    ) {
      throw new Error('Refresh token tests require an isolated test database');
    }

    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
        }),

        DatabaseModule,

        SessionModule,
      ],
    }).compile();

    await moduleRef.init();

    prisma = moduleRef.get(PrismaService);

    sessions = moduleRef.get(SessionService);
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
        email: `refresh-${randomUUID()}@example.test`,

        displayName: 'Refresh Token Test User',

        status: UserStatus.ACTIVE,

        emailVerifiedAt: new Date(),
      },
    });

    createdUserIds.push(user.id);

    const { session } = await sessions.createSession({
      userId: user.id,

      clientId: randomUUID(),

      clientType: ClientType.WEB,
    });

    const family = await prisma.refreshTokenFamily.create({
      data: {
        sessionId: session.id,

        expiresAt: session.absoluteExpiresAt,
      },
    });

    return {
      user,
      session,
      family,
    };
  }

  async function createToken(
    fixture: Awaited<ReturnType<typeof createFixture>>,

    generation = 0,
  ) {
    const material = generateRefreshToken();

    const token = await prisma.refreshToken.create({
      data: {
        familyId: fixture.family.id,

        tokenHash: material.tokenHash,

        generation,

        expiresAt: fixture.session.expiresAt,
      },
    });

    return {
      token,
      material,
    };
  }

  it('creates an active token family', async () => {
    const { family, session } = await createFixture();

    expect(family.sessionId).toBe(session.id);

    expect(family.status).toBe(RefreshTokenFamilyStatus.ACTIVE);

    expect(family.revokedAt).toBeNull();

    expect(family.compromisedAt).toBeNull();
  });

  it('stores only the refresh token hash', async () => {
    const fixture = await createFixture();

    const { token, material } = await createToken(fixture);

    expect(token.tokenHash).toBe(material.tokenHash);

    expect(token.tokenHash).not.toBe(material.token);

    expect(token).not.toHaveProperty('refreshToken');
  });

  it('enforces one family per session', async () => {
    const fixture = await createFixture();

    await expect(
      prisma.refreshTokenFamily.create({
        data: {
          sessionId: fixture.session.id,

          expiresAt: fixture.session.absoluteExpiresAt,
        },
      }),
    ).rejects.toThrow();
  });

  it('enforces globally unique token hashes', async () => {
    const first = await createFixture();

    const second = await createFixture();

    const { token } = await createToken(first);

    await expect(
      prisma.refreshToken.create({
        data: {
          familyId: second.family.id,

          tokenHash: token.tokenHash,

          generation: 0,

          expiresAt: second.session.expiresAt,
        },
      }),
    ).rejects.toThrow();
  });

  it('rejects duplicate generations in the same family', async () => {
    const fixture = await createFixture();

    const { token } = await createToken(fixture);

    await prisma.refreshToken.update({
      where: {
        id: token.id,
      },

      data: {
        consumedAt: new Date(Math.max(Date.now(), token.issuedAt.getTime())),
      },
    });

    await expect(createToken(fixture, 0)).rejects.toThrow();
  });

  it('rejects multiple current tokens in the same family', async () => {
    const fixture = await createFixture();

    await createToken(fixture, 0);

    await expect(createToken(fixture, 1)).rejects.toThrow();
  });

  it('allows a new generation after consuming the previous token', async () => {
    const fixture = await createFixture();

    const { token } = await createToken(fixture);

    await prisma.refreshToken.update({
      where: {
        id: token.id,
      },

      data: {
        consumedAt: new Date(Math.max(Date.now(), token.issuedAt.getTime())),
      },
    });

    const next = await createToken(fixture, 1);

    expect(next.token.generation).toBe(1);

    expect(next.token.consumedAt).toBeNull();
  });

  it('rejects invalid token hashes', async () => {
    const fixture = await createFixture();

    await expect(
      prisma.refreshToken.create({
        data: {
          familyId: fixture.family.id,

          tokenHash: 'invalid-hash',

          generation: 0,

          expiresAt: fixture.session.expiresAt,
        },
      }),
    ).rejects.toThrow();
  });

  it('rejects negative token generations', async () => {
    const fixture = await createFixture();

    await expect(createToken(fixture, -1)).rejects.toThrow();
  });

  it('rejects invalid expiration timestamps', async () => {
    const fixture = await createFixture();

    await expect(
      prisma.refreshToken.create({
        data: {
          familyId: fixture.family.id,

          tokenHash: generateRefreshToken().tokenHash,

          generation: 0,

          issuedAt: new Date(),

          expiresAt: new Date(0),
        },
      }),
    ).rejects.toThrow();
  });

  it('rejects invalid consumption timestamps', async () => {
    const fixture = await createFixture();

    const { token } = await createToken(fixture);

    await expect(
      prisma.refreshToken.update({
        where: {
          id: token.id,
        },

        data: {
          consumedAt: new Date(0),
        },
      }),
    ).rejects.toThrow();
  });

  it('rejects invalid revocation timestamps', async () => {
    const fixture = await createFixture();

    const { token } = await createToken(fixture);

    await expect(
      prisma.refreshToken.update({
        where: {
          id: token.id,
        },

        data: {
          revokedAt: new Date(0),
        },
      }),
    ).rejects.toThrow();
  });

  it('rejects revoked families without revocation metadata', async () => {
    const fixture = await createFixture();

    await expect(
      prisma.refreshTokenFamily.update({
        where: {
          id: fixture.family.id,
        },

        data: {
          status: RefreshTokenFamilyStatus.REVOKED,
        },
      }),
    ).rejects.toThrow();
  });

  it('rejects active families with revocation metadata', async () => {
    const fixture = await createFixture();

    await expect(
      prisma.refreshTokenFamily.update({
        where: {
          id: fixture.family.id,
        },

        data: {
          revokedAt: new Date(),

          revocationReason: RefreshTokenRevocationReason.USER_LOGOUT,
        },
      }),
    ).rejects.toThrow();
  });

  it('supports valid family revocation', async () => {
    const fixture = await createFixture();

    const family = await prisma.refreshTokenFamily.update({
      where: {
        id: fixture.family.id,
      },

      data: {
        status: RefreshTokenFamilyStatus.REVOKED,

        revokedAt: new Date(),

        revocationReason: RefreshTokenRevocationReason.USER_LOGOUT,
      },
    });

    expect(family.status).toBe(RefreshTokenFamilyStatus.REVOKED);

    expect(family.revokedAt).not.toBeNull();
  });

  it('supports compromised family state', async () => {
    const fixture = await createFixture();

    const now = new Date();

    const family = await prisma.refreshTokenFamily.update({
      where: {
        id: fixture.family.id,
      },

      data: {
        status: RefreshTokenFamilyStatus.COMPROMISED,

        revokedAt: now,

        compromisedAt: now,

        revocationReason: RefreshTokenRevocationReason.TOKEN_REUSE,
      },
    });

    expect(family.status).toBe(RefreshTokenFamilyStatus.COMPROMISED);

    expect(family.compromisedAt).not.toBeNull();
  });

  it('rejects compromised families without compromise timestamps', async () => {
    const fixture = await createFixture();

    await expect(
      prisma.refreshTokenFamily.update({
        where: {
          id: fixture.family.id,
        },

        data: {
          status: RefreshTokenFamilyStatus.COMPROMISED,

          revokedAt: new Date(),

          revocationReason: RefreshTokenRevocationReason.TOKEN_REUSE,
        },
      }),
    ).rejects.toThrow();
  });

  it('cascades token deletion when a family is deleted', async () => {
    const fixture = await createFixture();

    const { token } = await createToken(fixture);

    await prisma.refreshTokenFamily.delete({
      where: {
        id: fixture.family.id,
      },
    });

    const result = await prisma.refreshToken.findUnique({
      where: {
        id: token.id,
      },
    });

    expect(result).toBeNull();
  });

  it('cascades family and token deletion when a session is deleted', async () => {
    const fixture = await createFixture();

    const { token } = await createToken(fixture);

    await prisma.session.delete({
      where: {
        id: fixture.session.id,
      },
    });

    expect(
      await prisma.refreshTokenFamily.findUnique({
        where: {
          id: fixture.family.id,
        },
      }),
    ).toBeNull();

    expect(
      await prisma.refreshToken.findUnique({
        where: {
          id: token.id,
        },
      }),
    ).toBeNull();
  });
});
