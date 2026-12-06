import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';

import { Test } from '@nestjs/testing';

import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

import { AppModule } from '../src/app.module.js';

import {
  ClientType,
  SessionStatus,
  UserStatus,
} from '../src/generated/prisma/enums.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { SessionService } from '../src/modules/session/services/session.service.js';

import { SessionExpirationService } from '../src/modules/session/services/session-expiration.service.js';

import { SessionRevocationService } from '../src/modules/session/services/session-revocation.service.js';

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
    throw new Error('Unsafe session expiration test environment');
  }
}

describe('Session expiration integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let sessions: SessionService;
  let expiration: SessionExpirationService;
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
    expiration = app.get(SessionExpirationService);
    revocation = app.get(SessionRevocationService);
  });

  beforeEach(async () => {
    // Cleanup operates globally, so this suite
    // requires an isolated test database.
    const existingSessions = await prisma.session.count();

    if (existingSessions !== 0) {
      throw new Error(
        'Session expiration tests require an empty session table',
      );
    }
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

  async function createSession() {
    const user = await prisma.user.create({
      data: {
        email: `expiration-${randomUUID()}@example.test`,
        displayName: 'Expiration test learner',
        status: UserStatus.ACTIVE,
        emailVerifiedAt: new Date(),
      },
    });

    createdUserIds.push(user.id);

    return sessions.createSession({
      userId: user.id,
      clientId: randomUUID(),
      clientType: ClientType.WEB,
    });
  }

  async function createExpiredSession(daysAgo = 1) {
    const { session } = await createSession();

    const rows = await prisma.$queryRaw<Array<{ now: Date }>>`
      SELECT clock_timestamp() AS now
    `;

    const now = rows[0]!.now.getTime();

    return prisma.session.update({
      where: { id: session.id },
      data: {
        authenticatedAt: new Date(now - (daysAgo + 10) * DAY_MS),

        lastActivityAt: new Date(now - (daysAgo + 7) * DAY_MS),

        expiresAt: new Date(now - daysAgo * DAY_MS),

        absoluteExpiresAt: new Date(now + 10 * DAY_MS),
      },
    });
  }

  async function getSession(sessionId: string) {
    return prisma.session.findUniqueOrThrow({
      where: { id: sessionId },
    });
  }

  it('returns zero when no sessions exist', async () => {
    expect(await expiration.expireBatch()).toEqual({
      expiredSessions: 0,
    });
  });

  it('marks an expired session as expired', async () => {
    const session = await createExpiredSession();

    expect(await expiration.expireBatch()).toEqual({
      expiredSessions: 1,
    });

    const stored = await getSession(session.id);

    expect(stored.status).toBe(SessionStatus.EXPIRED);

    expect(stored.revokedAt).toBeNull();

    expect(stored.revocationReason).toBeNull();
  });

  it('preserves active sessions with future expiration', async () => {
    const { session } = await createSession();

    expect(await expiration.expireBatch()).toEqual({
      expiredSessions: 0,
    });

    expect((await getSession(session.id)).status).toBe(SessionStatus.ACTIVE);
  });

  it('preserves revoked sessions', async () => {
    const session = await createExpiredSession();

    await revocation.revokeSession({
      userId: session.userId,
      sessionId: session.id,
    });

    const previous = await getSession(session.id);

    expect(await expiration.expireBatch()).toEqual({
      expiredSessions: 0,
    });

    expect(await getSession(session.id)).toEqual(previous);
  });

  it('makes expiration processing idempotent', async () => {
    const session = await createExpiredSession();

    await expiration.expireBatch();

    const previous = await getSession(session.id);

    expect(await expiration.expireBatch()).toEqual({
      expiredSessions: 0,
    });

    expect(await getSession(session.id)).toEqual(previous);
  });

  it('respects the configured batch size', async () => {
    await createExpiredSession();
    await createExpiredSession();
    await createExpiredSession();

    expect(await expiration.expireBatch(2)).toEqual({
      expiredSessions: 2,
    });

    expect(
      await prisma.session.count({
        where: {
          status: SessionStatus.ACTIVE,
        },
      }),
    ).toBe(1);
  });

  it('processes the oldest expired sessions first', async () => {
    const oldest = await createExpiredSession(5);

    const newest = await createExpiredSession(1);

    await expiration.expireBatch(1);

    expect((await getSession(oldest.id)).status).toBe(SessionStatus.EXPIRED);

    expect((await getSession(newest.id)).status).toBe(SessionStatus.ACTIVE);
  });

  it('processes remaining sessions in later batches', async () => {
    await createExpiredSession();
    await createExpiredSession();
    await createExpiredSession();

    const first = await expiration.expireBatch(2);

    const second = await expiration.expireBatch(2);

    const third = await expiration.expireBatch(2);

    expect(first.expiredSessions).toBe(2);
    expect(second.expiredSessions).toBe(1);
    expect(third.expiredSessions).toBe(0);
  });

  it('supports concurrent expiration processing', async () => {
    for (let index = 0; index < 6; index++) {
      await createExpiredSession();
    }

    const results = await Promise.all([
      expiration.expireBatch(3),
      expiration.expireBatch(3),
    ]);

    expect(
      results.reduce((total, result) => total + result.expiredSessions, 0),
    ).toBe(6);

    expect(
      await prisma.session.count({
        where: {
          status: SessionStatus.EXPIRED,
        },
      }),
    ).toBe(6);
  });

  it('rejects expired sessions even before cleanup', async () => {
    const session = await createExpiredSession();

    expect((await getSession(session.id)).status).toBe(SessionStatus.ACTIVE);

    expect(
      await sessions.findActiveSession({
        userId: session.userId,
        sessionId: session.id,
      }),
    ).toBeNull();
  });

  it.each([0, -1, 1.5, 1001, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects invalid batch size %s',
    async (size) => {
      await expect(expiration.expireBatch(size)).rejects.toThrow(
        'Invalid session expiration batch size',
      );
    },
  );
});
