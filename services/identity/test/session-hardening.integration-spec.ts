import { randomUUID } from 'node:crypto';

import { UnauthorizedException, type INestApplication } from '@nestjs/common';

import { Test } from '@nestjs/testing';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module.js';

import {
  ClientType,
  SessionStatus,
  SessionRevocationReason,
  UserStatus,
} from '../src/generated/prisma/enums.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { SessionService } from '../src/modules/session/services/session.service.js';

import { SessionRenewalService } from '../src/modules/session/services/session-renewal.service.js';

import { SessionRevocationService } from '../src/modules/session/services/session-revocation.service.js';

import { SessionExpirationService } from '../src/modules/session/services/session-expiration.service.js';

function deferred() {
  let resolve!: () => void;

  const promise = new Promise<void>((done) => {
    resolve = done;
  });

  return { promise, resolve };
}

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
    throw new Error('Unsafe session test environment');
  }
}

describe('Session production hardening', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let sessions: SessionService;
  let renewal: SessionRenewalService;
  let revocation: SessionRevocationService;
  let expiration: SessionExpirationService;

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
    expiration = app.get(SessionExpirationService);
  });

  afterEach(async () => {
    if (prisma && createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: {
          id: { in: createdUserIds },
        },
      });

      createdUserIds.length = 0;
    }
  });

  afterAll(async () => {
    await app?.close();
  });

  async function createFixture() {
    const user = await prisma.user.create({
      data: {
        email: `hardening-${randomUUID()}@example.test`,
        displayName: 'Session test learner',
        status: UserStatus.ACTIVE,
        emailVerifiedAt: new Date(),
      },
    });

    createdUserIds.push(user.id);

    const clientId = randomUUID();

    const result = await sessions.createSession({
      userId: user.id,
      clientId,
      clientType: ClientType.WEB,
    });

    return {
      user,
      clientId,
      ...result,
      input: {
        userId: user.id,
        sessionId: result.session.id,
      },
    };
  }

  it('rejects expiration before authentication', async () => {
    const { session } = await createFixture();

    await expect(
      prisma.session.update({
        where: { id: session.id },
        data: {
          expiresAt: new Date(session.authenticatedAt.getTime() - 1),
        },
      }),
    ).rejects.toThrow();
  });

  it('rejects expiration equal to authentication', async () => {
    const { session } = await createFixture();

    await expect(
      prisma.session.update({
        where: { id: session.id },
        data: {
          expiresAt: session.authenticatedAt,
        },
      }),
    ).rejects.toThrow();
  });

  it('rejects expiration beyond absolute expiration', async () => {
    const { session } = await createFixture();

    await expect(
      prisma.session.update({
        where: { id: session.id },
        data: {
          expiresAt: new Date(session.absoluteExpiresAt.getTime() + 1),
        },
      }),
    ).rejects.toThrow();
  });

  it('rejects revoked status without revocation metadata', async () => {
    const { session } = await createFixture();

    await expect(
      prisma.session.update({
        where: { id: session.id },
        data: {
          status: SessionStatus.REVOKED,
        },
      }),
    ).rejects.toThrow();
  });

  it('rejects active status with revocation metadata', async () => {
    const { session } = await createFixture();

    await expect(
      prisma.session.update({
        where: { id: session.id },
        data: {
          revokedAt: new Date(),
          revocationReason: SessionRevocationReason.USER_LOGOUT,
        },
      }),
    ).rejects.toThrow();
  });

  it('rejects revoked status without a reason', async () => {
    const { session } = await createFixture();

    await expect(
      prisma.session.update({
        where: { id: session.id },
        data: {
          status: SessionStatus.REVOKED,
          revokedAt: new Date(),
        },
      }),
    ).rejects.toThrow();
  });

  it('rejects revoked status without a timestamp', async () => {
    const { session } = await createFixture();

    await expect(
      prisma.session.update({
        where: { id: session.id },
        data: {
          status: SessionStatus.REVOKED,
          revocationReason: SessionRevocationReason.USER_LOGOUT,
        },
      }),
    ).rejects.toThrow();
  });

  it('allows expiration equal to absolute expiration', async () => {
    const { session } = await createFixture();

    const updated = await prisma.session.update({
      where: { id: session.id },
      data: {
        expiresAt: session.absoluteExpiresAt,
      },
    });

    expect(updated.expiresAt).toEqual(updated.absoluteExpiresAt);
  });

  it('rejects a session expiring at database time', async () => {
    const { session, input } = await createFixture();

    await prisma.$executeRaw`
      UPDATE sessions
      SET
        authenticated_at =
          statement_timestamp() - interval '1 day',
        last_activity_at =
          statement_timestamp() - interval '1 hour',
        expires_at = statement_timestamp()
      WHERE id = ${session.id}::uuid
    `;

    expect(await sessions.findActiveSession(input)).toBeNull();

    await expect(renewal.renewSession(input)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('revokes a session when renewal obtains the lock first', async () => {
    const { input, session } = await createFixture();

    const renewed = deferred();
    const release = deferred();

    const renewalTransaction = prisma.$transaction(
      async (tx) => {
        await renewal.renewSession(input, tx);

        renewed.resolve();

        await release.promise;
      },
      { timeout: 10_000 },
    );

    // Reject promptly if the first transaction fails
    // before reaching the synchronization point.
    await Promise.race([
      renewed.promise,
      renewalTransaction.then(() => {
        throw new Error('Unexpected transaction completion');
      }),
    ]);

    const logout = revocation.revokeSession(input);

    try {
      release.resolve();

      const [, result] = await Promise.all([renewalTransaction, logout]);

      expect(result.revokedSessions).toBe(1);
    } finally {
      release.resolve();

      await Promise.allSettled([renewalTransaction, logout]);
    }

    const stored = await prisma.session.findUniqueOrThrow({
      where: { id: session.id },
    });

    expect(stored.status).toBe(SessionStatus.REVOKED);
  });

  it('rejects renewal when revocation commits first', async () => {
    const { input, session } = await createFixture();

    const revoked = deferred();
    const release = deferred();

    const revocationTransaction = prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`
          SELECT id
          FROM users
          WHERE id = ${input.userId}::uuid
          FOR UPDATE
        `;

        await tx.$executeRaw`
          UPDATE sessions
          SET
            status = 'REVOKED',
            revoked_at = clock_timestamp(),
            revocation_reason = 'USER_LOGOUT',
            updated_at = clock_timestamp()
          WHERE id = ${session.id}::uuid
        `;

        revoked.resolve();

        await release.promise;
      },
      { timeout: 10_000 },
    );

    await Promise.race([
      revoked.promise,
      revocationTransaction.then(() => {
        throw new Error('Unexpected transaction completion');
      }),
    ]);

    const renewalAttempt = renewal.renewSession(input);

    const assertion = expect(renewalAttempt).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    try {
      release.resolve();

      await Promise.all([revocationTransaction, assertion]);
    } finally {
      release.resolve();

      await Promise.allSettled([
        revocationTransaction,
        renewalAttempt,
        assertion,
      ]);
    }

    expect(await sessions.findActiveSession(input)).toBeNull();
  });

  it('skips a locked expired session during maintenance', async () => {
    if ((await prisma.session.count()) !== 0) {
      throw new Error('Maintenance test requires an empty session table');
    }

    const { session } = await createFixture();

    await prisma.$executeRaw`
      UPDATE sessions
      SET
        authenticated_at =
          statement_timestamp() - interval '10 days',
        last_activity_at =
          statement_timestamp() - interval '8 days',
        expires_at =
          statement_timestamp() - interval '1 day'
      WHERE id = ${session.id}::uuid
    `;

    const locked = deferred();
    const release = deferred();

    const transaction = prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`
          SELECT id
          FROM sessions
          WHERE id = ${session.id}::uuid
          FOR UPDATE
        `;

        locked.resolve();

        await release.promise;
      },
      { timeout: 10_000 },
    );

    try {
      await Promise.race([
        locked.promise,
        transaction.then(() => {
          throw new Error('Unexpected transaction completion');
        }),
      ]);

      expect(await expiration.expireBatch(1)).toEqual({
        expiredSessions: 0,
      });
    } finally {
      release.resolve();
      await transaction;
    }

    expect(await expiration.expireBatch(1)).toEqual({
      expiredSessions: 1,
    });
  });
});
