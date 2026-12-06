import { randomUUID } from 'node:crypto';

import { UnauthorizedException } from '@nestjs/common';

import type { INestApplication } from '@nestjs/common';

import { Test } from '@nestjs/testing';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module.js';

import {
  ClientType,
  SessionStatus,
  UserStatus,
} from '../src/generated/prisma/enums.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { SessionService } from '../src/modules/session/services/session.service.js';

import { SessionRenewalService } from '../src/modules/session/services/session-renewal.service.js';

import { SessionRevocationService } from '../src/modules/session/services/session-revocation.service.js';

import { SESSION_POLICY } from '../src/modules/session/constants/session.constants.js';

const DAY_MS = 24 * 60 * 60 * 1_000;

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
    throw new Error('Unsafe session renewal test environment');
  }
}

describe('Session renewal integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let sessions: SessionService;
  let renewal: SessionRenewalService;
  let revocation: SessionRevocationService;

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
    renewal = app.get(SessionRenewalService);
    revocation = app.get(SessionRevocationService);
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

  async function createUser() {
    const user = await prisma.user.create({
      data: {
        email: `renewal-${randomUUID()}@example.test`,
        displayName: 'Renewal test learner',
        status: UserStatus.ACTIVE,
        emailVerifiedAt: new Date(),
      },
    });

    createdUserIds.push(user.id);

    return user;
  }

  async function createFixture() {
    const user = await createUser();

    const result = await sessions.createSession({
      userId: user.id,
      clientId: randomUUID(),
      clientType: ClientType.WEB,
      displayName: 'Test browser',
    });

    return {
      user,
      ...result,
      input: {
        userId: user.id,
        sessionId: result.session.id,
      },
    };
  }

  async function getDatabaseTime(): Promise<Date> {
    const rows = await prisma.$queryRaw<Array<{ now: Date }>>`
      SELECT clock_timestamp() AS now
    `;

    return rows[0]!.now;
  }

  async function setSessionAge(
    sessionId: string,
    ageDays: number,
    lastActivityDaysAgo: number,
    expirationDaysFromNow: number,
    absoluteDaysFromNow: number,
  ) {
    const now = (await getDatabaseTime()).getTime();

    return prisma.session.update({
      where: { id: sessionId },
      data: {
        authenticatedAt: new Date(now - ageDays * DAY_MS),

        lastActivityAt: new Date(now - lastActivityDaysAgo * DAY_MS),

        expiresAt: new Date(now + expirationDaysFromNow * DAY_MS),

        absoluteExpiresAt: new Date(now + absoluteDaysFromNow * DAY_MS),
      },
    });
  }

  it('renews an active session', async () => {
    const { session, input } = await createFixture();

    const previous = await setSessionAge(session.id, 5, 5, 2, 25);

    const renewed = await renewal.renewSession(input);

    expect(renewed.lastActivityAt.getTime()).toBeGreaterThan(
      previous.lastActivityAt.getTime(),
    );

    expect(renewed.expiresAt.getTime()).toBeGreaterThan(
      previous.expiresAt.getTime(),
    );

    expect(renewed.expiresAt.getTime() - renewed.lastActivityAt.getTime()).toBe(
      SESSION_POLICY.inactivityTimeoutMs,
    );
  });

  it('preserves absolute expiration', async () => {
    const { session, input } = await createFixture();

    const renewed = await renewal.renewSession(input);

    expect(renewed.absoluteExpiresAt).toEqual(session.absoluteExpiresAt);
  });

  it('caps renewal at absolute expiration', async () => {
    const { session, input } = await createFixture();

    const previous = await setSessionAge(session.id, 28, 6, 1, 2);

    const renewed = await renewal.renewSession(input);

    expect(renewed.expiresAt).toEqual(previous.absoluteExpiresAt);
  });

  it('rejects inactivity-expired sessions', async () => {
    const { session, input } = await createFixture();

    await setSessionAge(session.id, 10, 8, -1, 20);

    await expect(renewal.renewSession(input)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects absolute-expired sessions', async () => {
    const { session, input } = await createFixture();

    await setSessionAge(session.id, 31, 2, -1, -1);

    await expect(renewal.renewSession(input)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects sessions marked expired', async () => {
    const { session, input } = await createFixture();

    await prisma.session.update({
      where: { id: session.id },
      data: {
        status: SessionStatus.EXPIRED,
      },
    });

    await expect(renewal.renewSession(input)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects revoked sessions', async () => {
    const { input } = await createFixture();

    await revocation.revokeSession(input);

    await expect(renewal.renewSession(input)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects revoked devices', async () => {
    const { device, input } = await createFixture();

    await prisma.device.update({
      where: { id: device.id },
      data: {
        revokedAt: new Date(),
      },
    });

    await expect(renewal.renewSession(input)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects suspended accounts', async () => {
    const { user, input } = await createFixture();

    await prisma.user.update({
      where: { id: user.id },
      data: {
        status: UserStatus.SUSPENDED,
      },
    });

    await expect(renewal.renewSession(input)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects accounts without email verification', async () => {
    const { user, input } = await createFixture();

    await prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerifiedAt: null,
      },
    });

    await expect(renewal.renewSession(input)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects another user session', async () => {
    const { session } = await createFixture();

    const anotherUser = await createUser();

    await expect(
      renewal.renewSession({
        userId: anotherUser.id,
        sessionId: session.id,
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects nonexistent sessions', async () => {
    const user = await createUser();

    await expect(
      renewal.renewSession({
        userId: user.id,
        sessionId: randomUUID(),
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects malformed identifiers', async () => {
    await expect(
      renewal.renewSession({
        userId: 'invalid',
        sessionId: randomUUID(),
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rolls back renewal with the parent transaction', async () => {
    const { session, input } = await createFixture();

    const previous = await setSessionAge(session.id, 5, 5, 2, 25);

    await expect(
      prisma.$transaction(async (tx) => {
        await renewal.renewSession(input, tx);

        throw new Error('Simulated token rotation failure');
      }),
    ).rejects.toThrow('Simulated token rotation failure');

    const stored = await prisma.session.findUniqueOrThrow({
      where: { id: session.id },
    });

    expect(stored).toEqual(previous);
  });

  it('does not resurrect a session during concurrent logout', async () => {
    const { session, input } = await createFixture();

    const results = await Promise.allSettled([
      renewal.renewSession(input),
      revocation.revokeSession(input),
    ]);

    expect(results[1]?.status).toBe('fulfilled');

    if (results[0]?.status === 'rejected') {
      expect(results[0].reason).toBeInstanceOf(UnauthorizedException);
    }

    const stored = await prisma.session.findUniqueOrThrow({
      where: { id: session.id },
    });

    expect(stored.status).toBe(SessionStatus.REVOKED);

    expect(await sessions.findActiveSession(input)).toBeNull();
  });

  it('preserves expiration limits during concurrent renewals', async () => {
    const { session, input } = await createFixture();

    await setSessionAge(session.id, 28, 6, 1, 2);

    const results = await Promise.all(
      Array.from({ length: 5 }, () => renewal.renewSession(input)),
    );

    for (const result of results) {
      expect(result.expiresAt.getTime()).toBeLessThanOrEqual(
        result.absoluteExpiresAt.getTime(),
      );
    }

    const stored = await prisma.session.findUniqueOrThrow({
      where: { id: session.id },
    });

    expect(stored.status).toBe(SessionStatus.ACTIVE);
  });

  it('rejects a backwards clock inconsistency', async () => {
    const { session, input } = await createFixture();

    const now = await getDatabaseTime();

    await prisma.session.update({
      where: { id: session.id },
      data: {
        lastActivityAt: new Date(now.getTime() + DAY_MS),
      },
    });

    await expect(renewal.renewSession(input)).rejects.toThrow(
      'Session clock consistency violation',
    );
  });
});
