import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';

import { Test } from '@nestjs/testing';

import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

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

import { createDeferred } from './helpers/deferred.js';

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
        email: `revocation-${randomUUID()}@example.test`,
        displayName: 'Revocation test learner',
        status: UserStatus.ACTIVE,
        emailVerifiedAt: new Date(),
      },
    });

    createdUserIds.push(user.id);

    return user;
  }

  async function createSession(
    userId: string,
    clientId: string = randomUUID(),
  ) {
    return sessions.createSession({
      userId,
      clientId,
      clientType: ClientType.WEB,
      displayName: 'Test browser',
    });
  }

  async function getSession(sessionId: string) {
    return prisma.session.findUniqueOrThrow({
      where: {
        id: sessionId,
      },
    });
  }

  async function getDevice(deviceId: string) {
    return prisma.device.findUniqueOrThrow({
      where: {
        id: deviceId,
      },
    });
  }

  it('revokes an owned active session', async () => {
    const user = await createUser();

    const { session } = await createSession(user.id);

    const result = await revocation.revokeSession({
      userId: user.id,
      sessionId: session.id,
    });

    expect(result.revoked).toBe(true);

    const stored = await getSession(session.id);

    expect(stored.status).toBe(SessionStatus.REVOKED);
    expect(stored.revokedAt).toBeInstanceOf(Date);

    expect(stored.revocationReason).toBe(SessionRevocationReason.USER_LOGOUT);
  });

  it('rejects authentication after session revocation', async () => {
    const user = await createUser();

    const { session } = await createSession(user.id);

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

    const { session } = await createSession(user.id);

    const input = {
      userId: user.id,
      sessionId: session.id,
    };

    expect(await revocation.revokeSession(input)).toEqual({
      revoked: true,
    });

    const first = await getSession(session.id);

    expect(await revocation.revokeSession(input)).toEqual({
      revoked: false,
    });

    const second = await getSession(session.id);

    expect(second.revokedAt).toEqual(first.revokedAt);

    expect(second.revocationReason).toBe(first.revocationReason);
  });

  it('does not revoke another user session', async () => {
    const owner = await createUser();
    const anotherUser = await createUser();

    const { session } = await createSession(owner.id);

    const result = await revocation.revokeSession({
      userId: anotherUser.id,
      sessionId: session.id,
    });

    expect(result.revoked).toBe(false);

    expect((await getSession(session.id)).status).toBe(SessionStatus.ACTIVE);
  });

  it('handles a nonexistent session', async () => {
    const user = await createUser();

    expect(
      await revocation.revokeSession({
        userId: user.id,
        sessionId: randomUUID(),
      }),
    ).toEqual({
      revoked: false,
    });
  });

  it('handles a nonexistent user', async () => {
    expect(
      await revocation.revokeSession({
        userId: randomUUID(),
        sessionId: randomUUID(),
      }),
    ).toEqual({
      revoked: false,
    });
  });

  it('rejects malformed identifiers', async () => {
    await expect(
      revocation.revokeSession({
        userId: 'invalid',
        sessionId: randomUUID(),
      }),
    ).rejects.toThrow('Invalid identifier');
  });

  it('does not revoke the associated device during logout', async () => {
    const user = await createUser();

    const { session, device } = await createSession(user.id);

    await revocation.revokeSession({
      userId: user.id,
      sessionId: session.id,
    });

    expect((await getDevice(device.id)).revokedAt).toBeNull();
  });

  it('does not revoke other sessions during single logout', async () => {
    const user = await createUser();

    const clientId = randomUUID();

    const first = await createSession(user.id, clientId);
    const second = await createSession(user.id, clientId);

    await revocation.revokeSession({
      userId: user.id,
      sessionId: first.session.id,
    });

    expect((await getSession(second.session.id)).status).toBe(
      SessionStatus.ACTIVE,
    );
  });

  it('revokes all sessions across multiple devices', async () => {
    const user = await createUser();

    const first = await createSession(user.id);
    const second = await createSession(user.id);

    const result = await revocation.revokeAllSessions(user.id);

    expect(result.revokedSessions).toBe(2);

    for (const id of [first.session.id, second.session.id]) {
      const stored = await getSession(id);

      expect(stored.status).toBe(SessionStatus.REVOKED);

      expect(stored.revocationReason).toBe(
        SessionRevocationReason.USER_LOGOUT_ALL,
      );
    }
  });

  it('isolates logout everywhere to the requested user', async () => {
    const firstUser = await createUser();
    const secondUser = await createUser();

    await createSession(firstUser.id);

    const other = await createSession(secondUser.id);

    await revocation.revokeAllSessions(firstUser.id);

    expect((await getSession(other.session.id)).status).toBe(
      SessionStatus.ACTIVE,
    );
  });

  it('preserves existing revocation reasons', async () => {
    const user = await createUser();

    const first = await createSession(user.id);

    await createSession(user.id);

    await revocation.revokeSession({
      userId: user.id,
      sessionId: first.session.id,
    });

    const original = await getSession(first.session.id);

    const result = await revocation.revokeAllSessions(user.id);

    expect(result.revokedSessions).toBe(1);

    const stored = await getSession(first.session.id);

    expect(stored.revocationReason).toBe(SessionRevocationReason.USER_LOGOUT);

    expect(stored.revokedAt).toEqual(original.revokedAt);
  });

  it('makes logout everywhere idempotent', async () => {
    const user = await createUser();

    await createSession(user.id);

    expect(await revocation.revokeAllSessions(user.id)).toEqual({
      revokedSessions: 1,
    });

    expect(await revocation.revokeAllSessions(user.id)).toEqual({
      revokedSessions: 0,
    });
  });

  it('allows a new login after logout everywhere', async () => {
    const user = await createUser();

    const first = await createSession(user.id);

    await revocation.revokeAllSessions(user.id);

    const second = await createSession(user.id, first.device.clientId);

    expect(second.device.id).toBe(first.device.id);

    expect(second.session.status).toBe(SessionStatus.ACTIVE);

    expect(second.session.id).not.toBe(first.session.id);
  });

  it('revokes a device and all its sessions', async () => {
    const user = await createUser();

    const clientId = randomUUID();

    const first = await createSession(user.id, clientId);
    const second = await createSession(user.id, clientId);

    const result = await revocation.revokeDevice({
      userId: user.id,
      deviceId: first.device.id,
    });

    expect(result).toEqual({
      deviceRevoked: true,
      revokedSessions: 2,
    });

    const device = await getDevice(first.device.id);

    expect(device.revokedAt).toBeInstanceOf(Date);

    for (const id of [first.session.id, second.session.id]) {
      const stored = await getSession(id);

      expect(stored.status).toBe(SessionStatus.REVOKED);

      expect(stored.revocationReason).toBe(
        SessionRevocationReason.DEVICE_REMOVED,
      );

      expect(stored.revokedAt).toEqual(device.revokedAt);
    }
  });

  it('does not revoke sessions on unrelated devices', async () => {
    const user = await createUser();

    const first = await createSession(user.id);
    const second = await createSession(user.id);

    await revocation.revokeDevice({
      userId: user.id,
      deviceId: first.device.id,
    });

    expect((await getSession(second.session.id)).status).toBe(
      SessionStatus.ACTIVE,
    );

    expect((await getDevice(second.device.id)).revokedAt).toBeNull();
  });

  it('does not revoke another user device', async () => {
    const owner = await createUser();
    const anotherUser = await createUser();

    const { device, session } = await createSession(owner.id);

    expect(
      await revocation.revokeDevice({
        userId: anotherUser.id,
        deviceId: device.id,
      }),
    ).toEqual({
      deviceRevoked: false,
      revokedSessions: 0,
    });

    expect((await getDevice(device.id)).revokedAt).toBeNull();

    expect((await getSession(session.id)).status).toBe(SessionStatus.ACTIVE);
  });

  it('makes repeated device revocation idempotent', async () => {
    const user = await createUser();

    const { device } = await createSession(user.id);

    const input = {
      userId: user.id,
      deviceId: device.id,
    };

    await revocation.revokeDevice(input);

    const original = await getDevice(device.id);

    expect(await revocation.revokeDevice(input)).toEqual({
      deviceRevoked: false,
      revokedSessions: 0,
    });

    expect((await getDevice(device.id)).revokedAt).toEqual(original.revokedAt);
  });

  it('rejects a new login from a revoked client identifier', async () => {
    const user = await createUser();

    const { device } = await createSession(user.id);

    await revocation.revokeDevice({
      userId: user.id,
      deviceId: device.id,
    });

    await expect(createSession(user.id, device.clientId)).rejects.toThrow(
      'Device is not available',
    );
  });

  it('handles concurrent logout requests safely', async () => {
    const user = await createUser();

    const { session } = await createSession(user.id);

    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        revocation.revokeSession({
          userId: user.id,
          sessionId: session.id,
        }),
      ),
    );

    expect(results.filter((result) => result.revoked)).toHaveLength(1);

    expect((await getSession(session.id)).status).toBe(SessionStatus.REVOKED);
  });

  it('rolls back device revocation if session revocation fails', async () => {
    const user = await createUser();

    const { device, session } = await createSession(user.id);

    const databaseTimeSpy = vi.spyOn(prisma, '$transaction');

    // Execute the actual transaction callback using
    // a transaction client that fails on session update.
    databaseTimeSpy.mockImplementationOnce(async (callback) => {
      if (typeof callback !== 'function') {
        throw new Error('Expected interactive transaction');
      }

      databaseTimeSpy.mockRestore();

      return prisma.$transaction(async (tx) => {
        const updateSpy = vi.spyOn(tx.session, 'updateMany');

        updateSpy.mockRejectedValueOnce(
          new Error('Simulated session update failure'),
        );

        try {
          return await callback(tx);
        } finally {
          updateSpy.mockRestore();
        }
      });
    });

    await expect(
      revocation.revokeDevice({
        userId: user.id,
        deviceId: device.id,
      }),
    ).rejects.toThrow('Simulated session update failure');

    expect((await getDevice(device.id)).revokedAt).toBeNull();

    expect((await getSession(session.id)).status).toBe(SessionStatus.ACTIVE);
  });

  it('revokes a login committed before logout everywhere', async () => {
    const user = await createUser();

    const sessionCreated = createDeferred<string>();
    const releaseTransaction = createDeferred<void>();

    const login = prisma.$transaction(
      async (tx) => {
        const result = await sessions.createSession(
          {
            userId: user.id,
            clientId: randomUUID(),
            clientType: ClientType.WEB,
          },
          tx,
        );

        sessionCreated.resolve(result.session.id);

        await releaseTransaction.promise;

        return result;
      },
      {
        timeout: 10_000,
      },
    );

    let logout:
      ReturnType<SessionRevocationService['revokeAllSessions']> | undefined;

    try {
      const sessionId = await Promise.race([
        sessionCreated.promise,
        login.then(() => {
          throw new Error('Login transaction completed unexpectedly');
        }),
      ]);

      logout = revocation.revokeAllSessions(user.id);

      // Prevent an early rejection from becoming unhandled.
      void logout.catch(() => undefined);

      releaseTransaction.resolve(undefined);

      await login;

      expect(await logout).toEqual({
        revokedSessions: 1,
      });

      expect((await getSession(sessionId)).status).toBe(SessionStatus.REVOKED);
    } finally {
      releaseTransaction.resolve(undefined);

      await Promise.allSettled([login, ...(logout ? [logout] : [])]);
    }
  });
});
