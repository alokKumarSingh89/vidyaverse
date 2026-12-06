import { randomUUID } from 'node:crypto';

import { UnauthorizedException } from '@nestjs/common';

import type { INestApplication } from '@nestjs/common';

import { Test } from '@nestjs/testing';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module.js';

import { ClientType, UserStatus } from '../src/generated/prisma/enums.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { SessionService } from '../src/modules/session/services/session.service.js';

import type { CreateSessionInput } from '../src/modules/session/types/session.types.js';

function assertTestEnvironment(): void {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error('Test database URL is missing');
  }

  const url = new URL(databaseUrl);

  if (
    process.env.NODE_ENV !== 'test' ||
    !['localhost', '127.0.0.1'].includes(url.hostname) ||
    url.pathname !== '/identity_test_db' ||
    process.env.OUTBOX_WORKER_ENABLED !== 'false'
  ) {
    throw new Error('Unsafe session integration test environment');
  }
}

describe('Session integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let sessions: SessionService;

  const createdUserIds: string[] = [];

  beforeAll(async () => {
    assertTestEnvironment();

    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = module.createNestApplication();

    await app.init();

    prisma = app.get(PrismaService);
    sessions = app.get(SessionService);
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
    await app?.close();
  });

  async function createUser(
    status: UserStatus = UserStatus.ACTIVE,
    verified = true,
  ) {
    const user = await prisma.user.create({
      data: {
        email: `session-${randomUUID()}@example.test`,
        displayName: 'Session test learner',
        status,
        emailVerifiedAt: verified ? new Date() : null,
      },
    });

    createdUserIds.push(user.id);

    return user;
  }

  function createInput(
    userId: string,
    clientId = randomUUID(),
  ): CreateSessionInput {
    return {
      userId,
      clientId,
      clientType: ClientType.WEB,
      displayName: 'Test browser',
    };
  }

  async function createActiveSession() {
    const user = await createUser();

    const result = await sessions.createSession(createInput(user.id));

    return {
      user,
      ...result,
    };
  }

  it('creates a session and its associated device', async () => {
    const { user, device, session } = await createActiveSession();

    expect(session.userId).toBe(user.id);
    expect(session.deviceId).toBe(device.id);
    expect(session.revokedAt).toBeNull();

    expect(session.expiresAt.getTime()).toBeGreaterThan(
      session.authenticatedAt.getTime(),
    );

    expect(session.absoluteExpiresAt.getTime()).toBeGreaterThanOrEqual(
      session.expiresAt.getTime(),
    );
  });

  it('uses the same device for repeated logins', async () => {
    const user = await createUser();
    const input = createInput(user.id);

    const first = await sessions.createSession(input);
    const second = await sessions.createSession(input);

    expect(first.device.id).toBe(second.device.id);
    expect(first.session.id).not.toBe(second.session.id);

    expect(
      await prisma.device.count({
        where: { userId: user.id },
      }),
    ).toBe(1);

    expect(
      await prisma.session.count({
        where: { userId: user.id },
      }),
    ).toBe(2);
  });

  it('rejects a nonexistent user', async () => {
    await expect(
      sessions.createSession(createInput(randomUUID())),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it.each([
    UserStatus.PENDING_VERIFICATION,
    UserStatus.SUSPENDED,
    UserStatus.DEACTIVATED,
  ])('rejects account status %s', async (status) => {
    const user = await createUser(status);

    await expect(
      sessions.createSession(createInput(user.id)),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(
      await prisma.device.count({
        where: { userId: user.id },
      }),
    ).toBe(0);

    expect(
      await prisma.session.count({
        where: { userId: user.id },
      }),
    ).toBe(0);
  });

  it('rejects an active but unverified account', async () => {
    const user = await createUser(UserStatus.ACTIVE, false);

    await expect(
      sessions.createSession(createInput(user.id)),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('returns a valid active session', async () => {
    const { user, session } = await createActiveSession();

    const result = await sessions.findActiveSession({
      userId: user.id,
      sessionId: session.id,
    });

    expect(result?.id).toBe(session.id);
  });

  it('rejects another user session', async () => {
    const { session } = await createActiveSession();

    const anotherUser = await createUser();

    expect(
      await sessions.findActiveSession({
        userId: anotherUser.id,
        sessionId: session.id,
      }),
    ).toBeNull();
  });

  it('rejects a nonexistent session', async () => {
    const user = await createUser();

    expect(
      await sessions.findActiveSession({
        userId: user.id,
        sessionId: randomUUID(),
      }),
    ).toBeNull();
  });

  it('rejects malformed session identifiers', async () => {
    const user = await createUser();

    expect(
      await sessions.findActiveSession({
        userId: user.id,
        sessionId: 'invalid',
      }),
    ).toBeNull();
  });

  it('rejects a session after account suspension', async () => {
    const { user, session } = await createActiveSession();

    await prisma.user.update({
      where: { id: user.id },
      data: {
        status: UserStatus.SUSPENDED,
      },
    });

    expect(
      await sessions.findActiveSession({
        userId: user.id,
        sessionId: session.id,
      }),
    ).toBeNull();
  });

  it('rejects a session after device revocation', async () => {
    const { user, device, session } = await createActiveSession();

    await prisma.device.update({
      where: { id: device.id },
      data: {
        revokedAt: new Date(),
      },
    });

    expect(
      await sessions.findActiveSession({
        userId: user.id,
        sessionId: session.id,
      }),
    ).toBeNull();
  });

  it('rejects an inactivity-expired session', async () => {
    const { user, session } = await createActiveSession();

    const day = 24 * 60 * 60 * 1000;
    const now = Date.now();

    await prisma.session.update({
      where: { id: session.id },
      data: {
        authenticatedAt: new Date(now - 10 * day),
        lastActivityAt: new Date(now - 8 * day),
        expiresAt: new Date(now - day),
        absoluteExpiresAt: new Date(now + 20 * day),
      },
    });

    expect(
      await sessions.findActiveSession({
        userId: user.id,
        sessionId: session.id,
      }),
    ).toBeNull();
  });

  it('rejects an absolute-expired session', async () => {
    const { user, session } = await createActiveSession();

    const day = 24 * 60 * 60 * 1000;
    const now = Date.now();

    await prisma.session.update({
      where: { id: session.id },
      data: {
        authenticatedAt: new Date(now - 31 * day),
        lastActivityAt: new Date(now - 2 * day),
        expiresAt: new Date(now - day),
        absoluteExpiresAt: new Date(now - day),
      },
    });

    expect(
      await sessions.findActiveSession({
        userId: user.id,
        sessionId: session.id,
      }),
    ).toBeNull();
  });

  it('throws unauthorized when an active session is required', async () => {
    const user = await createUser();

    await expect(
      sessions.requireActiveSession({
        userId: user.id,
        sessionId: randomUUID(),
      }),
    ).rejects.toThrow('Invalid or expired session');
  });

  it('rolls back device and session with the parent transaction', async () => {
    const user = await createUser();
    const input = createInput(user.id);

    await expect(
      prisma.$transaction(async (tx) => {
        await sessions.createSession(input, tx);

        throw new Error('Simulated authentication failure');
      }),
    ).rejects.toThrow('Simulated authentication failure');

    expect(
      await prisma.device.count({
        where: { userId: user.id },
      }),
    ).toBe(0);

    expect(
      await prisma.session.count({
        where: { userId: user.id },
      }),
    ).toBe(0);
  });

  it('creates independent sessions for concurrent logins', async () => {
    const user = await createUser();
    const input = createInput(user.id);

    const results = await Promise.all(
      Array.from({ length: 5 }, () => sessions.createSession(input)),
    );

    expect(new Set(results.map((item) => item.device.id)).size).toBe(1);

    expect(new Set(results.map((item) => item.session.id)).size).toBe(5);

    expect(
      await prisma.session.count({
        where: { userId: user.id },
      }),
    ).toBe(5);
  });
});
