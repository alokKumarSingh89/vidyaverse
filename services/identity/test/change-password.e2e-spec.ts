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
  SessionStatus,
  SessionRevocationReason,
  UserStatus,
} from '../src/generated/prisma/enums.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { PasswordService } from '../src/modules/auth/services/password.service.js';

import { RateLimitService } from '../src/modules/rate-limit/services/rate-limit.service.js';

const BASE_URL = '/api/v1';

describe('Change password HTTP lifecycle', () => {
  let app: INestApplication;

  let prisma: PrismaService;

  let passwords: PasswordService;

  let passwordHash: string;

  const currentPassword = 'Current-secure-password-2026';

  const newPassword = 'New-secure-password-2026';

  const createdUserIds: string[] = [];

  const consume = vi.fn();

  beforeAll(async () => {
    const databaseUrl = new URL(process.env.DATABASE_URL ?? '');

    if (
      process.env.NODE_ENV !== 'test' ||
      !['localhost', '127.0.0.1'].includes(databaseUrl.hostname) ||
      databaseUrl.pathname !== '/identity_test_db' ||
      process.env.OUTBOX_WORKER_ENABLED !== 'false'
    ) {
      throw new Error('Change password E2E requires an isolated test database');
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

    passwordHash = await passwords.hash(currentPassword);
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

  async function createUser() {
    const user = await prisma.user.create({
      data: {
        email: `password-${randomUUID()}@example.test`,

        displayName: 'Password Test User',

        status: UserStatus.ACTIVE,

        emailVerifiedAt: new Date(),

        credential: {
          create: {
            passwordHash,
          },
        },
      },
    });

    createdUserIds.push(user.id);

    return user;
  }

  function loginRequest(
    email: string,

    password = currentPassword,
  ) {
    return request(app.getHttpServer()).post(`${BASE_URL}/auth/login`).send({
      email,

      password,

      clientId: randomUUID(),

      clientType: ClientType.WEB,

      deviceName: 'Password Test Browser',
    });
  }

  async function login(
    email: string,

    password = currentPassword,
  ) {
    const response = await loginRequest(
      email,

      password,
    ).expect(200);

    return response.body as {
      accessToken: string;

      refreshToken: string;

      session: {
        id: string;

        deviceId: string;
      };
    };
  }

  function changePassword(
    accessToken: string,

    input = {
      currentPassword,

      newPassword,
    },
  ) {
    return request(app.getHttpServer())
      .post(`${BASE_URL}/auth/change-password`)
      .set(
        'Authorization',

        `Bearer ${accessToken}`,
      )
      .send(input);
  }

  function profile(accessToken: string) {
    return request(app.getHttpServer()).get(`${BASE_URL}/users/me`).set(
      'Authorization',

      `Bearer ${accessToken}`,
    );
  }

  function refresh(refreshToken: string) {
    return request(app.getHttpServer()).post(`${BASE_URL}/auth/refresh`).send({
      refreshToken,
    });
  }

  it('rejects unauthenticated requests', async () => {
    await request(app.getHttpServer())
      .post(`${BASE_URL}/auth/change-password`)
      .send({
        currentPassword,

        newPassword,
      })
      .expect(401);
  });

  it('changes the password successfully', async () => {
    const user = await createUser();

    const session = await login(user.email!);

    await changePassword(session.accessToken)
      .expect(200)
      .expect('Cache-Control', 'no-store')
      .expect({
        success: true,

        revokedSessions: 1,

        requiresReauthentication: true,
      });
  });

  it('persists the new Argon2 password hash', async () => {
    const user = await createUser();

    const session = await login(user.email!);

    await changePassword(session.accessToken).expect(200);

    const credential = await prisma.credential.findUniqueOrThrow({
      where: {
        userId: user.id,
      },
    });

    expect(credential.passwordHash).not.toBe(passwordHash);

    expect(credential.passwordHash).not.toBe(newPassword);

    expect(
      await passwords.verify(
        newPassword,

        credential.passwordHash,
      ),
    ).toBe(true);
  });

  it('rejects login using the old password', async () => {
    const user = await createUser();

    const session = await login(user.email!);

    await changePassword(session.accessToken).expect(200);

    await loginRequest(
      user.email!,

      currentPassword,
    ).expect(401);
  });

  it('allows login using the new password', async () => {
    const user = await createUser();

    const session = await login(user.email!);

    await changePassword(session.accessToken).expect(200);

    const newSession = await login(
      user.email!,

      newPassword,
    );

    await profile(newSession.accessToken).expect(200);
  });

  it('rejects an incorrect current password', async () => {
    const user = await createUser();

    const session = await login(user.email!);

    await changePassword(
      session.accessToken,

      {
        currentPassword: 'incorrect-password',

        newPassword,
      },
    ).expect(401);

    await profile(session.accessToken).expect(200);

    const credential = await prisma.credential.findUniqueOrThrow({
      where: {
        userId: user.id,
      },
    });

    expect(credential.passwordHash).toBe(passwordHash);
  });

  it('rejects reuse of the current password', async () => {
    const user = await createUser();

    const session = await login(user.email!);

    await changePassword(
      session.accessToken,

      {
        currentPassword,

        newPassword: currentPassword,
      },
    ).expect(400);
  });

  it('rejects invalid new password length', async () => {
    const user = await createUser();

    const session = await login(user.email!);

    await changePassword(
      session.accessToken,

      {
        currentPassword,

        newPassword: 'short',
      },
    ).expect(400);
  });

  it('rejects unexpected request properties', async () => {
    const user = await createUser();

    const session = await login(user.email!);

    await request(app.getHttpServer())
      .post(`${BASE_URL}/auth/change-password`)
      .set(
        'Authorization',

        `Bearer ${session.accessToken}`,
      )
      .send({
        currentPassword,

        newPassword,

        userId: randomUUID(),
      })
      .expect(400);
  });

  it('revokes every existing session', async () => {
    const user = await createUser();

    const first = await login(user.email!);

    const second = await login(user.email!);

    const third = await login(user.email!);

    const response = await changePassword(first.accessToken).expect(200);

    expect(response.body.revokedSessions).toBe(3);

    for (const session of [first, second, third]) {
      await profile(session.accessToken).expect(401);

      await refresh(session.refreshToken).expect(401);
    }

    const sessions = await prisma.session.findMany({
      where: {
        userId: user.id,
      },
    });

    expect(sessions).toHaveLength(3);

    expect(
      sessions.every(
        (session) =>
          session.status === SessionStatus.REVOKED &&
          session.revocationReason === SessionRevocationReason.PASSWORD_CHANGED,
      ),
    ).toBe(true);
  });

  it('preserves registered devices', async () => {
    const user = await createUser();

    const session = await login(user.email!);

    await changePassword(session.accessToken).expect(200);

    const device = await prisma.device.findUniqueOrThrow({
      where: {
        id: session.session.deviceId,
      },
    });

    expect(device.revokedAt).toBeNull();
  });

  it('does not affect another user sessions', async () => {
    const firstUser = await createUser();

    const secondUser = await createUser();

    const first = await login(firstUser.email!);

    const second = await login(secondUser.email!);

    await changePassword(first.accessToken).expect(200);

    await profile(second.accessToken).expect(200);

    await refresh(second.refreshToken).expect(200);
  });

  it('allows only one concurrent password change', async () => {
    const user = await createUser();

    const first = await login(user.email!);

    const second = await login(user.email!);

    const responses = await Promise.all([
      changePassword(
        first.accessToken,

        {
          currentPassword,

          newPassword: 'Concurrent-password-one-2026',
        },
      ),

      changePassword(
        second.accessToken,

        {
          currentPassword,

          newPassword: 'Concurrent-password-two-2026',
        },
      ),
    ]);

    expect(
      responses.filter((response) => response.status === 200),
    ).toHaveLength(1);

    const rejected = responses.find((response) => response.status !== 200);

    expect([401, 409]).toContain(rejected?.status);
  });

  it('applies the change password rate-limit policy', async () => {
    const user = await createUser();

    const session = await login(user.email!);

    await changePassword(session.accessToken).expect(200);

    expect(consume).toHaveBeenCalledWith(
      {
        name: 'change-password',

        limit: 5,

        windowMs: 900_000,
      },

      expect.any(String),
    );
  });

  it('returns 429 when rate limited', async () => {
    const user = await createUser();

    const session = await login(user.email!);

    consume.mockResolvedValue({
      allowed: false,

      limit: 5,

      remaining: 0,

      retryAfterSeconds: 60,

      resetAfterSeconds: 60,
    });

    await changePassword(session.accessToken)
      .expect(429)
      .expect('Retry-After', '60');

    await profile(session.accessToken).expect(200);

    const credential = await prisma.credential.findUniqueOrThrow({
      where: {
        userId: user.id,
      },
    });

    expect(credential.passwordHash).toBe(passwordHash);
  });

  it('does not expose password material in the response', async () => {
    const user = await createUser();

    const session = await login(user.email!);

    const response = await changePassword(session.accessToken).expect(200);

    const serialized = JSON.stringify(response.body);

    expect(serialized).not.toContain(currentPassword);

    expect(serialized).not.toContain(newPassword);

    expect(serialized).not.toContain(passwordHash);

    expect(serialized).not.toContain('passwordHash');
  });
});
