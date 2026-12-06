import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';

import { Test } from '@nestjs/testing';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module.js';

import {
  ClientType,
  SessionRevocationReason,
  SessionStatus,
  UserStatus,
} from '../src/generated/prisma/enums.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { SessionService } from '../src/modules/session/services/session.service.js';

import { SessionRevocationService } from '../src/modules/session/services/session-revocation.service.js';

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
    throw new Error('Unsafe session revocation test environment');
  }
}

describe('Session revocation integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let sessions: SessionService;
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
        email: `revocation-${randomUUID()}@example.test`,
        displayName: 'Revocation test learner',
        status: UserStatus.ACTIVE,
        emailVerifiedAt: new Date(),
      },
    });

    createdUserIds.push(user.id);

    return user;
  }

  async function login(userId: string, clientId = randomUUID()) {
    return sessions.createSession({
      userId,
      clientId,
      clientType: ClientType.WEB,
      displayName: 'Test browser',
    });
  }

  async function getSession(sessionId: string) {
    return prisma.session.findUniqueOrThrow({
      where: { id: sessionId },
    });
  }

  it('revokes an individual session', async () => {
    const user = await createUser();
    const { session } = await login(user.id);

    const result = await revocation.revokeSession({
      userId: user.id,
      sessionId: session.id,
    });

    expect(result.revokedSessions).toBe(1);

    const stored = await getSession(session.id);

    expect(stored.status).toBe(SessionStatus.REVOKED);

    expect(stored.revokedAt).toBeInstanceOf(Date);

    expect(stored.revocationReason).toBe(SessionRevocationReason.USER_LOGOUT);
  });

  it('rejects a revoked session during validation', async () => {
    const user = await createUser();
    const { session } = await login(user.id);

    await revocation.revokeSession({
      userId: user.id,
      sessionId: session.id,
    });

    expect(
      await sessions.findActiveSession({
        userId: user.id,
        sessionId: session.id,
      }),
    ).toBeNull();
  });

  it('makes repeated logout idempotent', async () => {
    const user = await createUser();
    const { session } = await login(user.id);

    const input = {
      userId: user.id,
      sessionId: session.id,
    };

    await revocation.revokeSession(input);

    const first = await getSession(session.id);

    const result = await revocation.revokeSession(input);

    const second = await getSession(session.id);

    expect(result.revokedSessions).toBe(0);
    expect(second).toEqual(first);
  });

  it('does not revoke another user session', async () => {
    const owner = await createUser();
    const anotherUser = await createUser();

    const { session } = await login(owner.id);

    const result = await revocation.revokeSession({
      userId: anotherUser.id,
      sessionId: session.id,
    });

    expect(result.revokedSessions).toBe(0);

    expect((await getSession(session.id)).status).toBe(SessionStatus.ACTIVE);
  });

  it('handles a nonexistent session safely', async () => {
    const user = await createUser();

    expect(
      await revocation.revokeSession({
        userId: user.id,
        sessionId: randomUUID(),
      }),
    ).toEqual({
      revokedSessions: 0,
    });
  });

  it('does not revoke other sessions on the same device', async () => {
    const user = await createUser();
    const clientId = randomUUID();

    const first = await login(user.id, clientId);
    const second = await login(user.id, clientId);

    await revocation.revokeSession({
      userId: user.id,
      sessionId: first.session.id,
    });

    expect((await getSession(second.session.id)).status).toBe(
      SessionStatus.ACTIVE,
    );
  });

  it('revokes all sessions belonging to a user', async () => {
    const user = await createUser();

    await login(user.id);
    await login(user.id);
    await login(user.id);

    const result = await revocation.revokeAllSessions(user.id);

    expect(result.revokedSessions).toBe(3);

    const stored = await prisma.session.findMany({
      where: { userId: user.id },
    });

    expect(
      stored.every(
        (session) =>
          session.status === SessionStatus.REVOKED &&
          session.revocationReason === SessionRevocationReason.USER_LOGOUT_ALL,
      ),
    ).toBe(true);
  });

  it('isolates logout-all across accounts', async () => {
    const firstUser = await createUser();
    const secondUser = await createUser();

    await login(firstUser.id);

    const second = await login(secondUser.id);

    await revocation.revokeAllSessions(firstUser.id);

    expect((await getSession(second.session.id)).status).toBe(
      SessionStatus.ACTIVE,
    );
  });

  it('preserves the original revocation reason', async () => {
    const user = await createUser();
    const { session } = await login(user.id);

    await revocation.revokeSession({
      userId: user.id,
      sessionId: session.id,
    });

    const original = await getSession(session.id);

    await revocation.revokeAllSessions(user.id);

    expect(await getSession(session.id)).toEqual(original);
  });

  it('preserves registered devices after logout-all', async () => {
    const user = await createUser();
    const { device } = await login(user.id);

    await revocation.revokeAllSessions(user.id);

    const stored = await prisma.device.findUniqueOrThrow({
      where: { id: device.id },
    });

    expect(stored.revokedAt).toBeNull();
  });

  it('allows a new login after logout-all', async () => {
    const user = await createUser();
    const clientId = randomUUID();

    const first = await login(user.id, clientId);

    await revocation.revokeAllSessions(user.id);

    const second = await login(user.id, clientId);

    expect(second.device.id).toBe(first.device.id);

    expect(second.session.id).not.toBe(first.session.id);

    expect(second.session.status).toBe(SessionStatus.ACTIVE);
  });

  it('revokes a device and all its active sessions', async () => {
    const user = await createUser();
    const clientId = randomUUID();

    const first = await login(user.id, clientId);

    await login(user.id, clientId);

    const result = await revocation.revokeDevice({
      userId: user.id,
      deviceId: first.device.id,
    });

    expect(result).toEqual({
      deviceRevoked: true,
      revokedSessions: 2,
    });

    const device = await prisma.device.findUniqueOrThrow({
      where: { id: first.device.id },
    });

    expect(device.revokedAt).toBeInstanceOf(Date);

    const stored = await prisma.session.findMany({
      where: {
        deviceId: first.device.id,
      },
    });

    expect(
      stored.every(
        (session) =>
          session.status === SessionStatus.REVOKED &&
          session.revocationReason === SessionRevocationReason.DEVICE_REMOVED,
      ),
    ).toBe(true);
  });

  it('does not revoke sessions on another device', async () => {
    const user = await createUser();

    const first = await login(user.id);
    const second = await login(user.id);

    await revocation.revokeDevice({
      userId: user.id,
      deviceId: first.device.id,
    });

    expect((await getSession(second.session.id)).status).toBe(
      SessionStatus.ACTIVE,
    );
  });

  it('prevents removing another user device', async () => {
    const owner = await createUser();
    const anotherUser = await createUser();

    const { device, session } = await login(owner.id);

    const result = await revocation.revokeDevice({
      userId: anotherUser.id,
      deviceId: device.id,
    });

    expect(result).toEqual({
      deviceRevoked: false,
      revokedSessions: 0,
    });

    expect((await getSession(session.id)).status).toBe(SessionStatus.ACTIVE);
  });

  it('makes repeated device revocation idempotent', async () => {
    const user = await createUser();

    const { device } = await login(user.id);

    const input = {
      userId: user.id,
      deviceId: device.id,
    };

    await revocation.revokeDevice(input);

    const original = await prisma.device.findUniqueOrThrow({
      where: { id: device.id },
    });

    expect(await revocation.revokeDevice(input)).toEqual({
      deviceRevoked: false,
      revokedSessions: 0,
    });

    expect(
      await prisma.device.findUniqueOrThrow({
        where: { id: device.id },
      }),
    ).toEqual(original);
  });

  it('rejects login using a revoked device identifier', async () => {
    const user = await createUser();
    const clientId = randomUUID();

    const { device } = await login(user.id, clientId);

    await revocation.revokeDevice({
      userId: user.id,
      deviceId: device.id,
    });

    await expect(login(user.id, clientId)).rejects.toThrow(
      'Device is not available',
    );

    expect(
      await prisma.session.count({
        where: { userId: user.id },
      }),
    ).toBe(1);
  });

  it('preserves sessions already marked expired', async () => {
    const user = await createUser();
    const { session } = await login(user.id);

    await prisma.session.update({
      where: { id: session.id },
      data: {
        status: SessionStatus.EXPIRED,
      },
    });

    const result = await revocation.revokeAllSessions(user.id);

    expect(result.revokedSessions).toBe(0);

    expect((await getSession(session.id)).status).toBe(SessionStatus.EXPIRED);
  });

  it('rejects expired status even with future timestamps', async () => {
    const user = await createUser();
    const { session } = await login(user.id);

    await prisma.session.update({
      where: { id: session.id },
      data: {
        status: SessionStatus.EXPIRED,
      },
    });

    expect(
      await sessions.findActiveSession({
        userId: user.id,
        sessionId: session.id,
      }),
    ).toBeNull();
  });

  it('handles concurrent logout requests idempotently', async () => {
    const user = await createUser();
    const { session } = await login(user.id);

    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        revocation.revokeSession({
          userId: user.id,
          sessionId: session.id,
        }),
      ),
    );

    const total = results.reduce(
      (sum, result) => sum + result.revokedSessions,
      0,
    );

    expect(total).toBe(1);

    expect((await getSession(session.id)).status).toBe(SessionStatus.REVOKED);
  });

  it('prevents an active session surviving concurrent device removal', async () => {
    const user = await createUser();
    const clientId = randomUUID();

    const { device } = await login(user.id, clientId);

    const results = await Promise.allSettled([
      login(user.id, clientId),

      revocation.revokeDevice({
        userId: user.id,
        deviceId: device.id,
      }),
    ]);

    expect(results[1]?.status).toBe('fulfilled');

    if (results[0]?.status === 'rejected') {
      expect(results[0].reason).toBeInstanceOf(Error);

      expect(results[0].reason.message).toBe('Device is not available');
    }

    expect(
      await prisma.session.count({
        where: {
          deviceId: device.id,
          status: SessionStatus.ACTIVE,
        },
      }),
    ).toBe(0);

    const stored = await prisma.device.findUniqueOrThrow({
      where: { id: device.id },
    });

    expect(stored.revokedAt).not.toBeNull();
  });

  it('rejects malformed identifiers', async () => {
    await expect(revocation.revokeAllSessions('invalid')).rejects.toThrow(
      'Invalid resource identifier',
    );
  });
});
