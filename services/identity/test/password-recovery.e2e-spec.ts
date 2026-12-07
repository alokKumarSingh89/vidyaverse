import { randomUUID } from 'node:crypto';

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

import type { INestApplication } from '@nestjs/common';

import { Test } from '@nestjs/testing';

import request from 'supertest';

import { AppModule } from '../src/app.module.js';

import { configureApplication } from '../src/config/app.configuration.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { PasswordService } from '../src/modules/auth/services/password.service.js';

import { RateLimitService } from '../src/modules/rate-limit/services/rate-limit.service.js';

import { OutboxService } from '../src/modules/outbox/services/outbox.service.js';

import { PasswordResetTokenService } from '../src/modules/password-management/services/password-reset-token.service.js';

import { PASSWORD_RESET_POLICY } from '../src/modules/password-management/constants/password-reset.constants.js';

describe('Password recovery HTTP E2E', () => {
  const oldPassword = 'OldSecurePassword123!';

  const newPassword = 'NewSecurePassword456!';

  const genericResponse = {
    message: PASSWORD_RESET_POLICY.genericResponseMessage,
  };

  let app: INestApplication;

  let prisma: PrismaService;

  let passwords: PasswordService;

  let tokens: PasswordResetTokenService;

  let outbox: OutboxService;

  let userId: string;

  let email: string;

  const userIds = new Set<string>();

  const rateLimiter = {
    consume: vi.fn(),
  };

  const allowed = {
    allowed: true,

    limit: 10,

    remaining: 9,

    retryAfterSeconds: 0,

    resetAfterSeconds: 60,
  };

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL ?? '');

    if (
      process.env.NODE_ENV !== 'test' ||
      !['localhost', '127.0.0.1'].includes(url.hostname) ||
      url.pathname !== '/identity_test_db' ||
      process.env.OUTBOX_WORKER_ENABLED !== 'false'
    ) {
      throw new Error('Unsafe password recovery test configuration');
    }

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(RateLimitService)
      .useValue(rateLimiter)
      .compile();

    app = moduleRef.createNestApplication();

    configureApplication(app);

    await app.init();

    prisma = app.get(PrismaService);

    passwords = app.get(PasswordService);

    tokens = app.get(PasswordResetTokenService);

    outbox = app.get(OutboxService);
  });

  beforeEach(async () => {
    rateLimiter.consume.mockReset().mockResolvedValue(allowed);

    email = `recovery-${randomUUID()}@example.test`;

    const passwordHash = await passwords.hash(oldPassword);

    const user = await prisma.user.create({
      data: {
        email,

        displayName: 'Recovery Test User',

        status: 'ACTIVE',

        emailVerifiedAt: new Date(),

        credential: {
          create: {
            passwordHash,
          },
        },
      },

      select: {
        id: true,
      },
    });

    userId = user.id;

    userIds.add(userId);
  });

  afterEach(async () => {
    vi.restoreAllMocks();

    const ids = Array.from(userIds);

    if (ids.length > 0) {
      await prisma.outboxEvent.deleteMany({
        where: {
          aggregateId: {
            in: ids,
          },
        },
      });

      await prisma.user.deleteMany({
        where: {
          id: {
            in: ids,
          },
        },
      });

      userIds.clear();
    }
  });

  afterAll(async () => {
    await app?.close();
  });

  function forgot(address: string = email) {
    return request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({
        email: address,
      });
  }

  function reset(
    token: string,

    password: string = newPassword,
  ) {
    return request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({
        token,

        newPassword: password,
      });
  }

  function login(password: string) {
    return request(app.getHttpServer()).post('/api/v1/auth/login').send({
      email,

      password,

      clientId: randomUUID(),

      clientType: 'WEB',
    });
  }

  async function createResetToken() {
    const credential = await prisma.credential.findUniqueOrThrow({
      where: {
        userId,
      },
    });

    const generated = tokens.generate();

    const now = new Date();

    const record = await prisma.passwordResetToken.create({
      data: {
        userId,

        tokenHash: generated.tokenHash,

        passwordChangedAt: credential.passwordChangedAt,

        createdAt: now,

        expiresAt: tokens.calculateExpiration({
          now,
        }),
      },
    });

    return {
      ...generated,

      id: record.id,
    };
  }

  it('accepts a forgot-password request', async () => {
    const response = await forgot().expect(202);

    expect(response.body).toEqual(genericResponse);

    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('returns the same response for unknown accounts', async () => {
    const response = await forgot(
      `unknown-${randomUUID()}@example.test`,
    ).expect(202);

    expect(response.body).toEqual(genericResponse);
  });

  it('rejects invalid email addresses', async () => {
    await forgot('invalid-email').expect(400);
  });

  it('rejects additional request properties', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({
        email,

        role: 'ADMIN',
      })
      .expect(400);
  });

  it('creates a reset token and encrypted outbox event', async () => {
    await forgot().expect(202);

    const records = await prisma.passwordResetToken.findMany({
      where: {
        userId,
      },
    });

    expect(records).toHaveLength(1);

    expect(records[0]!.tokenHash).toMatch(/^[a-f0-9]{64}$/);

    const events = await prisma.outboxEvent.findMany({
      where: {
        aggregateId: userId,

        eventType: 'identity.password.reset.requested.v1',
      },
    });

    expect(events).toHaveLength(1);

    expect(events[0]!.payload).toMatchObject({
      passwordResetTokenId: records[0]!.id,

      encryptedToken: {
        version: 1,

        iv: expect.any(String),

        ciphertext: expect.any(String),

        authTag: expect.any(String),
      },
    });
  });

  it('preserves an existing valid reset link', async () => {
    const existing = await createResetToken();

    await forgot().expect(202);

    const records = await prisma.passwordResetToken.findMany({
      where: {
        userId,
      },
    });

    expect(records).toHaveLength(1);

    expect(records[0]!.id).toBe(existing.id);

    expect(records[0]!.revokedAt).toBeNull();
  });

  it('allows only one concurrent token issuance', async () => {
    const responses = await Promise.all([forgot(), forgot(), forgot()]);

    expect(responses.map((response) => response.status)).toEqual([
      202, 202, 202,
    ]);

    const count = await prisma.passwordResetToken.count({
      where: {
        userId,
      },
    });

    expect(count).toBe(1);

    expect(
      await prisma.outboxEvent.count({
        where: {
          aggregateId: userId,

          eventType: 'identity.password.reset.requested.v1',
        },
      }),
    ).toBe(1);
  });

  it('rolls back token creation when outbox enqueue fails', async () => {
    vi.spyOn(
      outbox,

      'enqueuePasswordReset',
    ).mockRejectedValueOnce(new Error('Injected outbox failure'));

    await forgot().expect(500);

    expect(
      await prisma.passwordResetToken.count({
        where: {
          userId,
        },
      }),
    ).toBe(0);
  });

  it('resets the password using a valid token', async () => {
    const generated = await createResetToken();

    const response = await reset(generated.token).expect(200);

    expect(response.body).toEqual({
      success: true,

      requiresReauthentication: true,
    });

    const credential = await prisma.credential.findUniqueOrThrow({
      where: {
        userId,
      },
    });

    expect(
      await passwords.verify(
        newPassword,

        credential.passwordHash,
      ),
    ).toBe(true);

    expect(
      await passwords.verify(
        oldPassword,

        credential.passwordHash,
      ),
    ).toBe(false);
  });

  it('consumes the reset token', async () => {
    const generated = await createResetToken();

    await reset(generated.token).expect(200);

    const record = await prisma.passwordResetToken.findUniqueOrThrow({
      where: {
        id: generated.id,
      },
    });

    expect(record.consumedAt).not.toBeNull();

    expect(record.revokedAt).toBeNull();
  });

  it('rejects token replay', async () => {
    const generated = await createResetToken();

    await reset(generated.token).expect(200);

    await reset(
      generated.token,

      'AnotherSecurePassword123!',
    ).expect(400);
  });

  it('rejects unknown reset tokens', async () => {
    await reset(tokens.generate().token).expect(400);
  });

  it('rejects expired reset tokens', async () => {
    const generated = await createResetToken();

    const expiredAt = new Date(Date.now() - 1_000);

    await prisma.passwordResetToken.update({
      where: {
        id: generated.id,
      },

      data: {
        createdAt: new Date(expiredAt.getTime() - 900_000),

        expiresAt: expiredAt,
      },
    });

    await reset(generated.token).expect(400);
  });

  it('rejects password reuse', async () => {
    const generated = await createResetToken();

    await reset(
      generated.token,

      oldPassword,
    ).expect(400);

    const record = await prisma.passwordResetToken.findUniqueOrThrow({
      where: {
        id: generated.id,
      },
    });

    expect(record.consumedAt).toBeNull();
  });

  it('rejects weak passwords', async () => {
    const generated = await createResetToken();

    await reset(
      generated.token,

      'short',
    ).expect(400);
  });

  it('allows only one concurrent token consumption', async () => {
    const generated = await createResetToken();

    const responses = await Promise.all([
      reset(
        generated.token,

        'ConcurrentPassword123!',
      ),

      reset(
        generated.token,

        'ConcurrentPassword456!',
      ),
    ]);

    const statuses = responses.map((response) => response.status).sort();

    expect(statuses).toEqual([200, 400]);
  });

  it('revokes all existing sessions', async () => {
    await login(oldPassword).expect(200);

    await login(oldPassword).expect(200);

    const generated = await createResetToken();

    await reset(generated.token).expect(200);

    const sessions = await prisma.session.findMany({
      where: {
        userId,
      },
    });

    expect(sessions).toHaveLength(2);

    for (const session of sessions) {
      expect(session.status).toBe('REVOKED');

      expect(session.revocationReason).toBe('PASSWORD_CHANGED');

      expect(session.revokedAt).not.toBeNull();
    }
  });

  it('rejects existing access tokens after reset', async () => {
    const loggedIn = await login(oldPassword).expect(200);

    const generated = await createResetToken();

    await reset(generated.token).expect(200);

    await request(app.getHttpServer())
      .get('/api/v1/users/me')
      .set(
        'Authorization',

        `Bearer ${loggedIn.body.accessToken}`,
      )
      .expect(401);
  });

  it('rejects existing refresh tokens after reset', async () => {
    const loggedIn = await login(oldPassword).expect(200);

    const generated = await createResetToken();

    await reset(generated.token).expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({
        refreshToken: loggedIn.body.refreshToken,
      })
      .expect(401);
  });

  it('allows login only with the new password', async () => {
    const generated = await createResetToken();

    await reset(generated.token).expect(200);

    await login(oldPassword).expect(401);

    await login(newPassword).expect(200);
  });

  it('invalidates reset tokens after authenticated password change', async () => {
    const loggedIn = await login(oldPassword).expect(200);

    const generated = await createResetToken();

    await request(app.getHttpServer())
      .post('/api/v1/auth/change-password')
      .set(
        'Authorization',

        `Bearer ${loggedIn.body.accessToken}`,
      )
      .send({
        currentPassword: oldPassword,

        newPassword,
      })
      .expect(200);

    const record = await prisma.passwordResetToken.findUniqueOrThrow({
      where: {
        id: generated.id,
      },
    });

    expect(record.revokedAt).not.toBeNull();

    await reset(
      generated.token,

      'AnotherSecurePassword123!',
    ).expect(400);
  });

  it('returns a generic response when account cooldown is exceeded', async () => {
    rateLimiter.consume.mockResolvedValueOnce(allowed).mockResolvedValueOnce({
      ...allowed,

      allowed: false,

      remaining: 0,

      retryAfterSeconds: 60,
    });

    const response = await forgot().expect(202);

    expect(response.body).toEqual(genericResponse);

    expect(
      await prisma.passwordResetToken.count({
        where: {
          userId,
        },
      }),
    ).toBe(0);
  });

  it('returns 429 when the IP rate limit is exceeded', async () => {
    rateLimiter.consume.mockResolvedValueOnce({
      ...allowed,

      allowed: false,

      remaining: 0,

      retryAfterSeconds: 60,
    });

    await forgot().expect(429);
  });
  it('rolls back password reset when session revocation fails', async () => {
    const loggedIn = await login(oldPassword).expect(200);

    const generated = await createResetToken();

    const before = await prisma.credential.findUniqueOrThrow({
      where: {
        userId,
      },
    });

    const triggerName = `test_reset_${randomUUID().replaceAll('-', '')}`;

    const functionName = `${triggerName}_fn`;

    try {
      await prisma.$executeRawUnsafe(`
      CREATE FUNCTION "${functionName}"()
      RETURNS trigger
      LANGUAGE plpgsql
      AS $$
      BEGIN
        IF NEW.user_id = TG_ARGV[0]::uuid
          AND NEW.status::text = 'REVOKED'
          AND NEW.revocation_reason::text =
            'PASSWORD_CHANGED'
        THEN
          RAISE EXCEPTION
            'Injected password reset rollback failure';
        END IF;

        RETURN NEW;
      END;
      $$
    `);

      await prisma.$executeRawUnsafe(`
      CREATE TRIGGER "${triggerName}"
      BEFORE UPDATE ON sessions
      FOR EACH ROW
      EXECUTE FUNCTION
        "${functionName}"('${userId}')
    `);

      await reset(generated.token).expect(500);

      const after = await prisma.credential.findUniqueOrThrow({
        where: {
          userId,
        },
      });

      expect(after.passwordHash).toBe(before.passwordHash);

      expect(after.passwordChangedAt.getTime()).toBe(
        before.passwordChangedAt.getTime(),
      );

      const record = await prisma.passwordResetToken.findUniqueOrThrow({
        where: {
          id: generated.id,
        },
      });

      expect(record.consumedAt).toBeNull();

      expect(record.revokedAt).toBeNull();

      const session = await prisma.session.findUniqueOrThrow({
        where: {
          id: loggedIn.body.session.id,
        },
      });

      expect(session.status).toBe('ACTIVE');

      expect(session.revokedAt).toBeNull();

      expect(
        await passwords.verify(
          oldPassword,

          after.passwordHash,
        ),
      ).toBe(true);

      expect(
        await passwords.verify(
          newPassword,

          after.passwordHash,
        ),
      ).toBe(false);
    } finally {
      try {
        await prisma.$executeRawUnsafe(`
        DROP TRIGGER IF EXISTS
          "${triggerName}" ON sessions
      `);
      } finally {
        await prisma.$executeRawUnsafe(`
        DROP FUNCTION IF EXISTS
          "${functionName}"()
      `);
      }
    }

    // The same token must remain usable
    // after the failed transaction.
    await reset(generated.token).expect(200);
  });
  it('replaces an expired reset token', async () => {
    const existing = await createResetToken();

    const createdAt = new Date(Date.now() - 1_200_000);

    await prisma.passwordResetToken.update({
      where: {
        id: existing.id,
      },

      data: {
        createdAt,

        expiresAt: new Date(createdAt.getTime() + 900_000),
      },
    });

    await forgot().expect(202);

    const records = await prisma.passwordResetToken.findMany({
      where: {
        userId,
      },
    });

    expect(records).toHaveLength(2);

    const previous = records.find((record) => record.id === existing.id);

    const replacement = records.find((record) => record.id !== existing.id);

    expect(previous?.revokedAt).not.toBeNull();

    expect(replacement).toBeDefined();

    expect(replacement?.revokedAt).toBeNull();

    expect(replacement?.consumedAt).toBeNull();
  });

  it('rejects a token bound to an outdated credential', async () => {
    const generated = await createResetToken();

    const credential = await prisma.credential.findUniqueOrThrow({
      where: {
        userId,
      },
    });

    await prisma.credential.update({
      where: {
        userId,
      },

      data: {
        passwordChangedAt: new Date(credential.passwordChangedAt.getTime() + 1),
      },
    });

    await reset(generated.token).expect(400);
  });

  it('rejects password reset for suspended users', async () => {
    const generated = await createResetToken();

    await prisma.user.update({
      where: {
        id: userId,
      },

      data: {
        status: 'SUSPENDED',
      },
    });

    await reset(generated.token).expect(400);
  });

  it('rejects password reset for unverified users', async () => {
    const generated = await createResetToken();

    await prisma.user.update({
      where: {
        id: userId,
      },

      data: {
        emailVerifiedAt: null,
      },
    });

    await reset(generated.token).expect(400);
  });

  it('does not issue reset tokens for suspended users', async () => {
    await prisma.user.update({
      where: {
        id: userId,
      },

      data: {
        status: 'SUSPENDED',
      },
    });

    const response = await forgot().expect(202);

    expect(response.body).toEqual(genericResponse);

    expect(
      await prisma.passwordResetToken.count({
        where: {
          userId,
        },
      }),
    ).toBe(0);
  });

  it('rejects unknown reset request properties', async () => {
    const generated = await createResetToken();

    await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({
        token: generated.token,

        newPassword,

        userId: randomUUID(),
      })
      .expect(400);
  });

  it('returns 429 for reset-password IP rate limiting', async () => {
    const generated = await createResetToken();

    rateLimiter.consume.mockResolvedValueOnce({
      ...allowed,

      allowed: false,

      remaining: 0,

      retryAfterSeconds: 60,
    });

    await reset(generated.token).expect(429);

    const record = await prisma.passwordResetToken.findUniqueOrThrow({
      where: {
        id: generated.id,
      },
    });

    expect(record.consumedAt).toBeNull();
  });
});
