import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';

import { Test } from '@nestjs/testing';

import request from 'supertest';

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
  ClientType,
  RefreshTokenFamilyStatus,
  SessionStatus,
  UserStatus,
} from '../src/generated/prisma/enums.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { PasswordService } from '../src/modules/auth/services/password.service.js';

import { AccessTokenService } from '../src/modules/token/services/access-token.service.js';

import { RateLimitService } from '../src/modules/rate-limit/services/rate-limit.service.js';

import { HashConcurrencyService } from '../src/modules/auth/services/hash-concurrency.service.js';

import { RefreshTokenRotationService } from '../src/modules/refresh-token/services/refresh-token-rotation.service.js';

import {
  generateRefreshToken,
  hashRefreshToken,
} from '../src/modules/refresh-token/utils/refresh-token.util.js';

const LOGIN_URL = '/api/v1/auth/login';

const REFRESH_URL = '/api/v1/auth/refresh';

const PROFILE_URL = '/api/v1/users/me';

describe('Login and refresh HTTP lifecycle', () => {
  let app: INestApplication;

  let prisma: PrismaService;

  let passwords: PasswordService;

  let accessTokens: AccessTokenService;

  let concurrency: HashConcurrencyService;

  let rotation: RefreshTokenRotationService;

  let passwordHash: string;

  const createdUserIds: string[] = [];

  const password = 'VidyaVerse-secure-password-2026';

  const consume = vi.fn();

  beforeAll(async () => {
    const databaseUrl = new URL(process.env.DATABASE_URL ?? '');

    if (
      process.env.NODE_ENV !== 'test' ||
      !['localhost', '127.0.0.1'].includes(databaseUrl.hostname) ||
      databaseUrl.pathname !== '/identity_test_db' ||
      process.env.OUTBOX_WORKER_ENABLED !== 'false'
    ) {
      throw new Error('Login E2E requires an isolated test database');
    }

    const { AppModule } = await import('../src/app.module.js');

    const { configureApplication } =
      await import('../src/config/app.configuration.js');

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(RateLimitService)
      .useValue({
        consume,
      })
      .compile();

    app = moduleRef.createNestApplication();

    configureApplication(app);

    await app.init();

    prisma = app.get(PrismaService);

    passwords = app.get(PasswordService);

    accessTokens = app.get(AccessTokenService);

    concurrency = app.get(HashConcurrencyService);

    rotation = app.get(RefreshTokenRotationService);

    passwordHash = await passwords.hash(password);
  });

  beforeEach(() => {
    consume.mockReset();

    consume.mockImplementation(async (policy: { limit: number }) => ({
      allowed: true,

      limit: policy.limit,

      remaining: policy.limit - 1,

      retryAfterSeconds: 0,

      resetAfterSeconds: 60,
    }));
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
    await app?.close();
  });

  async function createFixture(status: UserStatus = UserStatus.ACTIVE) {
    const user = await prisma.user.create({
      data: {
        email: `login-${randomUUID()}@example.test`,

        displayName: 'Login Test User',

        status,

        emailVerifiedAt: new Date(),

        credential: {
          create: {
            passwordHash,
          },
        },
      },
    });

    createdUserIds.push(user.id);

    return {
      user,

      input: {
        email: user.email!,

        password,

        clientId: randomUUID(),

        clientType: ClientType.WEB,

        deviceName: 'Test Browser',
      },
    };
  }

  type Fixture = Awaited<ReturnType<typeof createFixture>>;

  async function login(fixture: Fixture) {
    const response = await request(app.getHttpServer())
      .post(LOGIN_URL)
      .send(fixture.input)
      .expect(200);

    return response.body as {
      user: {
        id: string;
        email: string;
        displayName: string;
      };

      session: {
        id: string;
        deviceId: string;
        expiresAt: string;
        absoluteExpiresAt: string;
      };

      accessToken: string;

      tokenType: 'Bearer';

      expiresIn: number;

      refreshToken: string;

      refreshTokenExpiresAt: string;
    };
  }

  function refresh(refreshToken: string) {
    return request(app.getHttpServer()).post(REFRESH_URL).send({
      refreshToken,
    });
  }

  it('logs in an active user', async () => {
    const fixture = await createFixture();

    const result = await login(fixture);

    expect(result.user.id).toBe(fixture.user.id);

    expect(result.tokenType).toBe('Bearer');

    expect(result.expiresIn).toBe(300);

    expect(result.refreshToken).toHaveLength(43);

    expect(result.accessToken.split('.')).toHaveLength(3);
  });

  it('persists the session and refresh family', async () => {
    const fixture = await createFixture();

    const result = await login(fixture);

    const session = await prisma.session.findUniqueOrThrow({
      where: {
        id: result.session.id,
      },
    });

    expect(session.userId).toBe(fixture.user.id);

    expect(session.status).toBe(SessionStatus.ACTIVE);

    const family = await prisma.refreshTokenFamily.findUniqueOrThrow({
      where: {
        sessionId: session.id,
      },
    });

    expect(family.status).toBe(RefreshTokenFamilyStatus.ACTIVE);

    const token = await prisma.refreshToken.findUniqueOrThrow({
      where: {
        tokenHash: hashRefreshToken(result.refreshToken),
      },
    });

    expect(token.familyId).toBe(family.id);

    expect(token.generation).toBe(0);
  });

  it('returns secure login response headers', async () => {
    const fixture = await createFixture();

    await request(app.getHttpServer())
      .post(LOGIN_URL)
      .send(fixture.input)
      .expect(200)
      .expect('Cache-Control', 'no-store')
      .expect('Pragma', 'no-cache');
  });

  it('does not expose credential information', async () => {
    const fixture = await createFixture();

    const result = await login(fixture);

    const serialized = JSON.stringify(result);

    expect(serialized).not.toContain(password);

    expect(serialized).not.toContain(passwordHash);

    expect(serialized).not.toContain('passwordHash');
  });

  it('accesses the protected profile after login', async () => {
    const fixture = await createFixture();

    const result = await login(fixture);

    const response = await request(app.getHttpServer())
      .get(PROFILE_URL)
      .set('Authorization', `Bearer ${result.accessToken}`)
      .expect(200);

    expect(response.body.user.id).toBe(fixture.user.id);
  });

  it('rejects incorrect passwords', async () => {
    const fixture = await createFixture();

    await request(app.getHttpServer())
      .post(LOGIN_URL)
      .send({
        ...fixture.input,

        password: 'incorrect-password',
      })
      .expect(401);
  });

  it('returns the same message for unknown users and incorrect passwords', async () => {
    const fixture = await createFixture();

    const wrongPassword = await request(app.getHttpServer())
      .post(LOGIN_URL)
      .send({
        ...fixture.input,

        password: 'incorrect-password',
      })
      .expect(401);

    const unknownUser = await request(app.getHttpServer())
      .post(LOGIN_URL)
      .send({
        ...fixture.input,

        email: `${randomUUID()}@example.test`,
      })
      .expect(401);

    expect(unknownUser.body.message).toBe(wrongPassword.body.message);
  });

  it.each([
    UserStatus.SUSPENDED,
    UserStatus.PENDING_VERIFICATION,
    UserStatus.DEACTIVATED,
  ])('rejects account status %s', async (status) => {
    const fixture = await createFixture(status);

    await request(app.getHttpServer())
      .post(LOGIN_URL)
      .send(fixture.input)
      .expect(401);
  });

  it('rejects invalid login DTOs', async () => {
    await request(app.getHttpServer())
      .post(LOGIN_URL)
      .send({
        email: 'invalid-email',
      })
      .expect(400);
  });

  it('rejects unexpected login properties', async () => {
    const fixture = await createFixture();

    await request(app.getHttpServer())
      .post(LOGIN_URL)
      .send({
        ...fixture.input,

        role: 'SUPER_ADMIN',
      })
      .expect(400);
  });

  it('applies the login rate-limit policy', async () => {
    const fixture = await createFixture();

    await login(fixture);

    expect(consume).toHaveBeenCalledWith(
      {
        name: 'login',

        limit: 20,

        windowMs: 900_000,
      },

      expect.any(String),
    );
  });

  it('returns 429 when login rate limiting rejects the request', async () => {
    consume.mockResolvedValue({
      allowed: false,

      limit: 20,

      remaining: 0,

      retryAfterSeconds: 60,

      resetAfterSeconds: 60,
    });

    const fixture = await createFixture();

    await request(app.getHttpServer())
      .post(LOGIN_URL)
      .send(fixture.input)
      .expect(429)
      .expect('Retry-After', '60');

    expect(
      await prisma.session.count({
        where: {
          userId: fixture.user.id,
        },
      }),
    ).toBe(0);
  });

  it('returns 503 when password hashing capacity is exhausted', async () => {
    const fixture = await createFixture();

    const releases: Array<() => void> = [];

    const operations = Array.from(
      {
        length: concurrency.getMaximumConcurrency(),
      },

      () =>
        concurrency.execute(
          () =>
            new Promise<void>((resolve) => {
              releases.push(resolve);
            }),
        ),
    );

    try {
      await request(app.getHttpServer())
        .post(LOGIN_URL)
        .send(fixture.input)
        .expect(503);
    } finally {
      releases.forEach((release) => release());

      await Promise.all(operations);
    }
  });

  it('refreshes access and refresh tokens', async () => {
    const fixture = await createFixture();

    const original = await login(fixture);

    const response = await refresh(original.refreshToken).expect(200);

    expect(response.body.accessToken).not.toBe(original.accessToken);

    expect(response.body.refreshToken).not.toBe(original.refreshToken);

    expect(response.body.tokenType).toBe('Bearer');

    expect(response.body.expiresIn).toBe(300);
  });

  it('returns secure refresh response headers', async () => {
    const fixture = await createFixture();

    const original = await login(fixture);

    await refresh(original.refreshToken)
      .expect(200)
      .expect('Cache-Control', 'no-store')
      .expect('Pragma', 'no-cache');
  });

  it('preserves the existing session during refresh', async () => {
    const fixture = await createFixture();

    const original = await login(fixture);

    const response = await refresh(original.refreshToken).expect(200);

    const principal = await accessTokens.verify(response.body.accessToken);

    expect(principal.sessionId).toBe(original.session.id);

    expect(
      await prisma.session.count({
        where: {
          userId: fixture.user.id,
        },
      }),
    ).toBe(1);
  });

  it('consumes the previous refresh token', async () => {
    const fixture = await createFixture();

    const original = await login(fixture);

    await refresh(original.refreshToken).expect(200);

    const token = await prisma.refreshToken.findUniqueOrThrow({
      where: {
        tokenHash: hashRefreshToken(original.refreshToken),
      },
    });

    expect(token.consumedAt).not.toBeNull();
  });

  it('rejects unknown refresh tokens', async () => {
    await refresh(generateRefreshToken().token).expect(401);
  });

  it('rejects malformed refresh tokens', async () => {
    await refresh('invalid-token').expect(400);
  });

  it('applies the refresh rate-limit policy', async () => {
    const fixture = await createFixture();

    const original = await login(fixture);

    await refresh(original.refreshToken).expect(200);

    expect(consume).toHaveBeenCalledWith(
      {
        name: 'refresh-token',

        limit: 30,

        windowMs: 60_000,
      },

      expect.any(String),
    );
  });

  it('rejects refresh when rate limited without consuming the token', async () => {
    const fixture = await createFixture();

    const original = await login(fixture);

    consume.mockResolvedValue({
      allowed: false,

      limit: 30,

      remaining: 0,

      retryAfterSeconds: 30,

      resetAfterSeconds: 30,
    });

    await refresh(original.refreshToken)
      .expect(429)
      .expect('Retry-After', '30');

    const token = await prisma.refreshToken.findUniqueOrThrow({
      where: {
        tokenHash: hashRefreshToken(original.refreshToken),
      },
    });

    expect(token.consumedAt).toBeNull();
  });

  it('revokes the session when a refresh token is reused', async () => {
    const fixture = await createFixture();

    const original = await login(fixture);

    const refreshed = await refresh(original.refreshToken).expect(200);

    await refresh(original.refreshToken).expect(401);

    await refresh(refreshed.body.refreshToken).expect(401);

    const session = await prisma.session.findUniqueOrThrow({
      where: {
        id: original.session.id,
      },
    });

    expect(session.status).toBe(SessionStatus.REVOKED);
  });

  it('rejects access tokens after refresh token reuse', async () => {
    const fixture = await createFixture();

    const original = await login(fixture);

    const refreshed = await refresh(original.refreshToken).expect(200);

    await refresh(original.refreshToken).expect(401);

    for (const token of [original.accessToken, refreshed.body.accessToken]) {
      await request(app.getHttpServer())
        .get(PROFILE_URL)
        .set('Authorization', `Bearer ${token}`)
        .expect(401);
    }
  });

  it('rolls back login when JWT signing fails', async () => {
    const fixture = await createFixture();

    vi.spyOn(accessTokens, 'issue').mockRejectedValueOnce(
      new Error('Forced signing failure'),
    );

    await request(app.getHttpServer())
      .post(LOGIN_URL)
      .send(fixture.input)
      .expect(500);

    expect(
      await prisma.session.count({
        where: {
          userId: fixture.user.id,
        },
      }),
    ).toBe(0);

    expect(
      await prisma.device.count({
        where: {
          userId: fixture.user.id,
        },
      }),
    ).toBe(0);
  });

  it('rolls back refresh rotation when JWT signing fails', async () => {
    const fixture = await createFixture();

    const original = await login(fixture);

    vi.spyOn(accessTokens, 'issue').mockRejectedValueOnce(
      new Error('Forced signing failure'),
    );

    await refresh(original.refreshToken).expect(500);

    const token = await prisma.refreshToken.findUniqueOrThrow({
      where: {
        tokenHash: hashRefreshToken(original.refreshToken),
      },
    });

    expect(token.consumedAt).toBeNull();

    expect(
      await prisma.refreshToken.count({
        where: {
          familyId: token.familyId,
        },
      }),
    ).toBe(1);

    await refresh(original.refreshToken).expect(200);
  });

  it('does not execute token issuance callbacks after reuse detection', async () => {
    const fixture = await createFixture();

    const original = await login(fixture);

    await refresh(original.refreshToken).expect(200);

    const operation = vi.fn();

    await expect(
      rotation.rotateAndExecute(
        {
          refreshToken: original.refreshToken,
        },

        operation,
      ),
    ).rejects.toThrow('Invalid or expired refresh token');

    expect(operation).not.toHaveBeenCalled();
  });
});
