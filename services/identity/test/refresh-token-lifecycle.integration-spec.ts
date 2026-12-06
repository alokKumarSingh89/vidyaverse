import { randomUUID } from 'node:crypto';

import { ConfigModule } from '@nestjs/config';

import { Test, type TestingModule } from '@nestjs/testing';

import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  ClientType,
  RefreshTokenFamilyStatus,
  RefreshTokenRevocationReason,
  SessionRevocationReason,
  SessionStatus,
  UserStatus,
} from '../src/generated/prisma/enums.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { DatabaseModule } from '../src/modules/database/database.module.js';

import { SessionModule } from '../src/modules/session/session.module.js';

import { SessionService } from '../src/modules/session/services/session.service.js';

import { SessionRevocationService } from '../src/modules/session/services/session-revocation.service.js';

import { SessionRenewalService } from '../src/modules/session/services/session-renewal.service.js';

import { RefreshTokenModule } from '../src/modules/refresh-token/refresh-token.module.js';

import { RefreshTokenIssuanceService } from '../src/modules/refresh-token/services/refresh-token-issuance.service.js';

import { RefreshTokenRotationService } from '../src/modules/refresh-token/services/refresh-token-rotation.service.js';

import { InvalidRefreshTokenError } from '../src/modules/refresh-token/errors/invalid-refresh-token.error.js';

import {
  generateRefreshToken,
  hashRefreshToken,
} from '../src/modules/refresh-token/utils/refresh-token.util.js';

describe('Refresh token lifecycle', () => {
  let moduleRef: TestingModule;

  let prisma: PrismaService;

  let sessions: SessionService;

  let revocation: SessionRevocationService;

  let renewal: SessionRenewalService;

  let issuance: RefreshTokenIssuanceService;

  let rotation: RefreshTokenRotationService;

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
        'Refresh token lifecycle tests require an isolated test database',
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

    renewal = moduleRef.get(SessionRenewalService);

    issuance = moduleRef.get(RefreshTokenIssuanceService);

    rotation = moduleRef.get(RefreshTokenRotationService);
  });

  afterEach(async () => {
    vi.restoreAllMocks();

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

  async function createSessionFixture() {
    const user = await prisma.user.create({
      data: {
        email: `refresh-${randomUUID()}@example.test`,

        displayName: 'Refresh Lifecycle User',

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

    return {
      user,
      session,
      device,
    };
  }

  async function createFixture() {
    const fixture = await createSessionFixture();

    const issued = await issuance.issueInitialToken({
      userId: fixture.user.id,

      sessionId: fixture.session.id,
    });

    const family = await prisma.refreshTokenFamily.findUniqueOrThrow({
      where: {
        sessionId: fixture.session.id,
      },
    });

    return {
      ...fixture,

      issued,

      family,
    };
  }

  async function findToken(refreshToken: string) {
    return prisma.refreshToken.findUniqueOrThrow({
      where: {
        tokenHash: hashRefreshToken(refreshToken),
      },
    });
  }

  it('issues an initial refresh token', async () => {
    const fixture = await createFixture();

    expect(fixture.issued.refreshToken).toHaveLength(43);

    const token = await findToken(fixture.issued.refreshToken);

    expect(token.generation).toBe(0);

    expect(token.consumedAt).toBeNull();

    expect(token.revokedAt).toBeNull();
  });

  it('creates exactly one active family', async () => {
    const fixture = await createFixture();

    expect(fixture.family.status).toBe(RefreshTokenFamilyStatus.ACTIVE);

    expect(fixture.family.expiresAt).toEqual(fixture.session.absoluteExpiresAt);
  });

  it('does not persist plaintext refresh tokens', async () => {
    const fixture = await createFixture();

    const token = await findToken(fixture.issued.refreshToken);

    expect(token.tokenHash).not.toBe(fixture.issued.refreshToken);

    expect(token.tokenHash).toHaveLength(64);
  });

  it('rejects duplicate initial issuance', async () => {
    const fixture = await createFixture();

    await expect(
      issuance.issueInitialToken({
        userId: fixture.user.id,

        sessionId: fixture.session.id,
      }),
    ).rejects.toThrow(InvalidRefreshTokenError);
  });

  it('rejects issuance for another user session', async () => {
    const fixture = await createSessionFixture();

    const other = await createSessionFixture();

    await expect(
      issuance.issueInitialToken({
        userId: other.user.id,

        sessionId: fixture.session.id,
      }),
    ).rejects.toThrow(InvalidRefreshTokenError);
  });

  it('allows only one concurrent initial issuance', async () => {
    const fixture = await createSessionFixture();

    const input = {
      userId: fixture.user.id,

      sessionId: fixture.session.id,
    };

    const results = await Promise.allSettled([
      issuance.issueInitialToken(input),

      issuance.issueInitialToken(input),
    ]);

    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);

    expect(
      results.filter((result) => result.status === 'rejected'),
    ).toHaveLength(1);

    expect(
      await prisma.refreshTokenFamily.count({
        where: {
          sessionId: fixture.session.id,
        },
      }),
    ).toBe(1);
  });

  it('rolls back initial issuance with the caller transaction', async () => {
    const fixture = await createSessionFixture();

    await expect(
      prisma.$transaction(async (tx) => {
        await issuance.issueInitialToken(
          {
            userId: fixture.user.id,

            sessionId: fixture.session.id,
          },

          tx,
        );

        throw new Error('Forced transaction rollback');
      }),
    ).rejects.toThrow('Forced transaction rollback');

    expect(
      await prisma.refreshTokenFamily.count({
        where: {
          sessionId: fixture.session.id,
        },
      }),
    ).toBe(0);
  });

  it('rotates a valid refresh token', async () => {
    const fixture = await createFixture();

    const rotated = await rotation.rotate({
      refreshToken: fixture.issued.refreshToken,
    });

    expect(rotated.refreshToken).not.toBe(fixture.issued.refreshToken);

    expect(rotated.userId).toBe(fixture.user.id);

    expect(rotated.sessionId).toBe(fixture.session.id);
  });

  it('consumes the previous token', async () => {
    const fixture = await createFixture();

    await rotation.rotate({
      refreshToken: fixture.issued.refreshToken,
    });

    const previous = await findToken(fixture.issued.refreshToken);

    expect(previous.consumedAt).not.toBeNull();
  });

  it('increments the token generation', async () => {
    const fixture = await createFixture();

    const rotated = await rotation.rotate({
      refreshToken: fixture.issued.refreshToken,
    });

    const token = await findToken(rotated.refreshToken);

    expect(token.generation).toBe(1);

    expect(token.familyId).toBe(fixture.family.id);
  });

  it('supports multiple sequential rotations', async () => {
    const fixture = await createFixture();

    let current = fixture.issued.refreshToken;

    for (let generation = 1; generation <= 3; generation++) {
      const rotated = await rotation.rotate({
        refreshToken: current,
      });

      current = rotated.refreshToken;

      const token = await findToken(current);

      expect(token.generation).toBe(generation);
    }

    expect(
      await prisma.refreshToken.count({
        where: {
          familyId: fixture.family.id,
        },
      }),
    ).toBe(4);
  });

  it('maintains exactly one current token', async () => {
    const fixture = await createFixture();

    await rotation.rotate({
      refreshToken: fixture.issued.refreshToken,
    });

    expect(
      await prisma.refreshToken.count({
        where: {
          familyId: fixture.family.id,

          consumedAt: null,

          revokedAt: null,
        },
      }),
    ).toBe(1);
  });

  it('renews the session during rotation', async () => {
    const fixture = await createFixture();

    await rotation.rotate({
      refreshToken: fixture.issued.refreshToken,
    });

    const session = await prisma.session.findUniqueOrThrow({
      where: {
        id: fixture.session.id,
      },
    });

    expect(session.lastActivityAt.getTime()).toBeGreaterThanOrEqual(
      fixture.session.lastActivityAt.getTime(),
    );

    expect(session.expiresAt.getTime()).toBeGreaterThanOrEqual(
      fixture.session.expiresAt.getTime(),
    );

    expect(session.absoluteExpiresAt).toEqual(
      fixture.session.absoluteExpiresAt,
    );
  });

  it('does not extend the absolute family expiration', async () => {
    const fixture = await createFixture();

    const rotated = await rotation.rotate({
      refreshToken: fixture.issued.refreshToken,
    });

    expect(rotated.expiresAt.getTime()).toBeLessThanOrEqual(
      fixture.family.expiresAt.getTime(),
    );

    const family = await prisma.refreshTokenFamily.findUniqueOrThrow({
      where: {
        id: fixture.family.id,
      },
    });

    expect(family.expiresAt).toEqual(fixture.family.expiresAt);
  });

  it('rejects malformed refresh tokens', async () => {
    await expect(
      rotation.rotate({
        refreshToken: 'invalid-token',
      }),
    ).rejects.toThrow(InvalidRefreshTokenError);
  });

  it('rejects unknown refresh tokens', async () => {
    await expect(
      rotation.rotate({
        refreshToken: generateRefreshToken().token,
      }),
    ).rejects.toThrow(InvalidRefreshTokenError);
  });

  it('rejects expired refresh tokens', async () => {
    const fixture = await createFixture();

    const token = await findToken(fixture.issued.refreshToken);

    await prisma.refreshToken.update({
      where: {
        id: token.id,
      },

      data: {
        issuedAt: new Date(Date.now() - 120_000),

        expiresAt: new Date(Date.now() - 60_000),
      },
    });

    await expect(
      rotation.rotate({
        refreshToken: fixture.issued.refreshToken,
      }),
    ).rejects.toThrow(InvalidRefreshTokenError);
  });

  it('rejects revoked refresh tokens', async () => {
    const fixture = await createFixture();

    const token = await findToken(fixture.issued.refreshToken);

    await prisma.refreshToken.update({
      where: {
        id: token.id,
      },

      data: {
        revokedAt: new Date(
          Math.max(
            Date.now(),

            token.issuedAt.getTime(),
          ),
        ),
      },
    });

    await expect(
      rotation.rotate({
        refreshToken: fixture.issued.refreshToken,
      }),
    ).rejects.toThrow(InvalidRefreshTokenError);
  });

  it('rejects revoked sessions', async () => {
    const fixture = await createFixture();

    await revocation.revokeSession({
      userId: fixture.user.id,

      sessionId: fixture.session.id,
    });

    await expect(
      rotation.rotate({
        refreshToken: fixture.issued.refreshToken,
      }),
    ).rejects.toThrow(InvalidRefreshTokenError);
  });

  it('rejects revoked devices', async () => {
    const fixture = await createFixture();

    await revocation.revokeDevice({
      userId: fixture.user.id,

      deviceId: fixture.device.id,
    });

    await expect(
      rotation.rotate({
        refreshToken: fixture.issued.refreshToken,
      }),
    ).rejects.toThrow(InvalidRefreshTokenError);
  });

  it('rejects suspended accounts', async () => {
    const fixture = await createFixture();

    await prisma.user.update({
      where: {
        id: fixture.user.id,
      },

      data: {
        status: UserStatus.SUSPENDED,
      },
    });

    await expect(
      rotation.rotate({
        refreshToken: fixture.issued.refreshToken,
      }),
    ).rejects.toThrow(InvalidRefreshTokenError);
  });

  it('rejects unverified accounts', async () => {
    const fixture = await createFixture();

    await prisma.user.update({
      where: {
        id: fixture.user.id,
      },

      data: {
        emailVerifiedAt: null,
      },
    });

    await expect(
      rotation.rotate({
        refreshToken: fixture.issued.refreshToken,
      }),
    ).rejects.toThrow(InvalidRefreshTokenError);
  });

  it('detects reuse of a consumed refresh token', async () => {
    const fixture = await createFixture();

    await rotation.rotate({
      refreshToken: fixture.issued.refreshToken,
    });

    await expect(
      rotation.rotate({
        refreshToken: fixture.issued.refreshToken,
      }),
    ).rejects.toThrow(InvalidRefreshTokenError);

    const family = await prisma.refreshTokenFamily.findUniqueOrThrow({
      where: {
        id: fixture.family.id,
      },
    });

    expect(family.status).toBe(RefreshTokenFamilyStatus.COMPROMISED);

    expect(family.revocationReason).toBe(
      RefreshTokenRevocationReason.TOKEN_REUSE,
    );

    expect(family.compromisedAt).not.toBeNull();

    expect(family.revokedAt).not.toBeNull();
  });

  it('revokes the current token after reuse detection', async () => {
    const fixture = await createFixture();

    const rotated = await rotation.rotate({
      refreshToken: fixture.issued.refreshToken,
    });

    await expect(
      rotation.rotate({
        refreshToken: fixture.issued.refreshToken,
      }),
    ).rejects.toThrow(InvalidRefreshTokenError);

    const current = await findToken(rotated.refreshToken);

    expect(current.revokedAt).not.toBeNull();

    await expect(
      rotation.rotate({
        refreshToken: rotated.refreshToken,
      }),
    ).rejects.toThrow(InvalidRefreshTokenError);
  });

  it('revokes the associated session after reuse detection', async () => {
    const fixture = await createFixture();

    await rotation.rotate({
      refreshToken: fixture.issued.refreshToken,
    });

    await expect(
      rotation.rotate({
        refreshToken: fixture.issued.refreshToken,
      }),
    ).rejects.toThrow(InvalidRefreshTokenError);

    const session = await prisma.session.findUniqueOrThrow({
      where: {
        id: fixture.session.id,
      },
    });

    expect(session.status).toBe(SessionStatus.REVOKED);

    expect(session.revocationReason).toBe(
      SessionRevocationReason.REFRESH_TOKEN_REUSE,
    );

    expect(session.revokedAt).not.toBeNull();

    expect(
      await sessions.findActiveSession({
        userId: fixture.user.id,

        sessionId: fixture.session.id,
      }),
    ).toBeNull();
  });

  it('does not revoke unrelated sessions', async () => {
    const fixture = await createFixture();

    const other = await sessions.createSession({
      userId: fixture.user.id,

      clientId: randomUUID(),

      clientType: ClientType.WEB,
    });

    await rotation.rotate({
      refreshToken: fixture.issued.refreshToken,
    });

    await expect(
      rotation.rotate({
        refreshToken: fixture.issued.refreshToken,
      }),
    ).rejects.toThrow(InvalidRefreshTokenError);

    expect(
      await sessions.findActiveSession({
        userId: fixture.user.id,

        sessionId: other.session.id,
      }),
    ).not.toBeNull();
  });

  it('detects concurrent reuse of the same refresh token', async () => {
    const fixture = await createFixture();

    const input = {
      refreshToken: fixture.issued.refreshToken,
    };

    const results = await Promise.allSettled([
      rotation.rotate(input),

      rotation.rotate(input),
    ]);

    const fulfilled = results.filter((result) => result.status === 'fulfilled');

    const rejected = results.filter((result) => result.status === 'rejected');

    expect(fulfilled).toHaveLength(1);

    expect(rejected).toHaveLength(1);

    const family = await prisma.refreshTokenFamily.findUniqueOrThrow({
      where: {
        id: fixture.family.id,
      },
    });

    expect(family.status).toBe(RefreshTokenFamilyStatus.COMPROMISED);

    expect(
      await prisma.refreshToken.count({
        where: {
          familyId: family.id,

          consumedAt: null,

          revokedAt: null,
        },
      }),
    ).toBe(0);
  });

  it('rolls back token consumption when session renewal fails', async () => {
    const fixture = await createFixture();

    vi.spyOn(
      renewal,

      'renewSession',
    ).mockRejectedValueOnce(new Error('Forced renewal failure'));

    await expect(
      rotation.rotate({
        refreshToken: fixture.issued.refreshToken,
      }),
    ).rejects.toThrow('Forced renewal failure');

    const token = await findToken(fixture.issued.refreshToken);

    expect(token.consumedAt).toBeNull();

    expect(token.revokedAt).toBeNull();

    expect(
      await prisma.refreshToken.count({
        where: {
          familyId: fixture.family.id,
        },
      }),
    ).toBe(1);
  });

  it('allows retry after a rolled-back rotation', async () => {
    const fixture = await createFixture();

    vi.spyOn(
      renewal,

      'renewSession',
    ).mockRejectedValueOnce(new Error('Temporary failure'));

    await expect(
      rotation.rotate({
        refreshToken: fixture.issued.refreshToken,
      }),
    ).rejects.toThrow('Temporary failure');

    const rotated = await rotation.rotate({
      refreshToken: fixture.issued.refreshToken,
    });

    expect(rotated.refreshToken).not.toBe(fixture.issued.refreshToken);
  });
});
