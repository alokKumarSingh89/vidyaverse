import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';

import { Test } from '@nestjs/testing';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module.js';

import { ClientType, UserStatus } from '../src/generated/prisma/enums.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { DeviceService } from '../src/modules/session/services/device.service.js';

import { createSessionExpiration } from '../src/modules/session/utils/session-expiration.util.js';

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
    throw new Error('Unsafe device integration test environment');
  }
}

describe('Device integration', () => {
  let app: INestApplication;

  let prisma: PrismaService;

  let deviceService: DeviceService;

  const createdUserIds: string[] = [];

  beforeAll(async () => {
    assertTestEnvironment();

    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = module.createNestApplication();

    await app.init();

    prisma = app.get(PrismaService);

    deviceService = app.get(DeviceService);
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
        email: `device-${randomUUID()}@example.test`,

        displayName: 'Test learner',

        status: UserStatus.ACTIVE,

        emailVerifiedAt: new Date(),
      },
    });

    createdUserIds.push(user.id);

    return user;
  }

  async function createDevice(userId: string, clientId: string = randomUUID()) {
    return deviceService.registerOrRecognize({
      userId,
      clientId,
      clientType: ClientType.WEB,
      displayName: 'Chrome on Mac',
    });
  }

  it('registers a new device', async () => {
    const user = await createUser();

    const clientId = randomUUID();

    const device = await createDevice(user.id, clientId);

    expect(device.userId).toBe(user.id);

    expect(device.clientId).toBe(clientId);

    expect(device.clientType).toBe(ClientType.WEB);

    expect(device.displayName).toBe('Chrome on Mac');

    expect(device.revokedAt).toBeNull();

    expect(device.lastSeenAt).toBeInstanceOf(Date);
  });

  it('recognizes an existing device', async () => {
    const user = await createUser();

    const clientId = randomUUID();

    const first = await createDevice(user.id, clientId);

    const second = await createDevice(user.id, clientId);

    expect(second.id).toBe(first.id);

    expect(second.createdAt).toEqual(first.createdAt);

    expect(
      await prisma.device.count({
        where: {
          userId: user.id,
          clientId,
        },
      }),
    ).toBe(1);
  });

  it('updates recognized device metadata', async () => {
    const user = await createUser();

    const first = await createDevice(user.id);

    const updated = await deviceService.registerOrRecognize({
      userId: user.id,
      clientId: first.clientId,
      clientType: ClientType.WEB,
      displayName: 'Updated browser',
    });

    expect(updated.id).toBe(first.id);

    expect(updated.displayName).toBe('Updated browser');
  });

  it('preserves the existing name when omitted', async () => {
    const user = await createUser();

    const first = await createDevice(user.id);

    const updated = await deviceService.registerOrRecognize({
      userId: user.id,
      clientId: first.clientId,
      clientType: ClientType.WEB,
    });

    expect(updated.displayName).toBe(first.displayName);
  });

  it('refreshes the device last-seen timestamp', async () => {
    const user = await createUser();

    const first = await createDevice(user.id);

    const previousTime = new Date(Date.now() - 60_000);

    await prisma.device.update({
      where: {
        id: first.id,
      },
      data: {
        lastSeenAt: previousTime,
      },
    });

    const updated = await createDevice(user.id, first.clientId);

    expect(updated.lastSeenAt.getTime()).toBeGreaterThan(
      previousTime.getTime(),
    );
  });

  it('supports multiple devices for one user', async () => {
    const user = await createUser();

    const first = await createDevice(user.id);

    const second = await createDevice(user.id);

    expect(first.id).not.toBe(second.id);

    expect(
      await prisma.device.count({
        where: {
          userId: user.id,
        },
      }),
    ).toBe(2);
  });

  it('isolates the same client identifier across accounts', async () => {
    const firstUser = await createUser();

    const secondUser = await createUser();

    const clientId = randomUUID();

    const first = await createDevice(firstUser.id, clientId);

    const second = await createDevice(secondUser.id, clientId);

    expect(first.id).not.toBe(second.id);

    expect(first.userId).toBe(firstUser.id);

    expect(second.userId).toBe(secondUser.id);
  });

  it('handles concurrent registration without duplicate devices', async () => {
    const user = await createUser();

    const clientId = randomUUID();

    const devices = await Promise.all(
      Array.from({ length: 10 }, () => createDevice(user.id, clientId)),
    );

    const uniqueIds = new Set(devices.map((device) => device.id));

    expect(uniqueIds.size).toBe(1);

    expect(
      await prisma.device.count({
        where: {
          userId: user.id,
          clientId,
        },
      }),
    ).toBe(1);
  });

  it('rejects registration for a revoked device', async () => {
    const user = await createUser();

    const device = await createDevice(user.id);

    const revoked = await prisma.device.update({
      where: {
        id: device.id,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    await expect(createDevice(user.id, device.clientId)).rejects.toThrow(
      'Device is not available',
    );

    const stored = await prisma.device.findUniqueOrThrow({
      where: {
        id: device.id,
      },
    });

    expect(stored).toEqual(revoked);
  });

  it('returns an active owned device', async () => {
    const user = await createUser();

    const device = await createDevice(user.id);

    const result = await deviceService.findOwnedDevice(user.id, device.id);

    expect(result?.id).toBe(device.id);
  });

  it('does not expose another user device', async () => {
    const owner = await createUser();

    const anotherUser = await createUser();

    const device = await createDevice(owner.id);

    expect(
      await deviceService.findOwnedDevice(anotherUser.id, device.id),
    ).toBeNull();
  });

  it('does not return revoked devices', async () => {
    const user = await createUser();

    const device = await createDevice(user.id);

    await prisma.device.update({
      where: {
        id: device.id,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    expect(await deviceService.findOwnedDevice(user.id, device.id)).toBeNull();
  });

  it('rejects devices referencing nonexistent users', async () => {
    const nonexistentUserId = randomUUID();

    await expect(createDevice(nonexistentUserId)).rejects.toThrow();

    expect(
      await prisma.device.count({
        where: {
          userId: nonexistentUserId,
        },
      }),
    ).toBe(0);
  });

  it('rolls back registration with its parent transaction', async () => {
    const user = await createUser();

    const clientId = randomUUID();

    await expect(
      prisma.$transaction(async (tx) => {
        await deviceService.registerOrRecognize(
          {
            userId: user.id,
            clientId,
            clientType: ClientType.WEB,
          },
          tx,
        );

        throw new Error('Simulated session creation failure');
      }),
    ).rejects.toThrow('Simulated session creation failure');

    expect(
      await prisma.device.count({
        where: {
          userId: user.id,
          clientId,
        },
      }),
    ).toBe(0);
  });

  it('prevents a session from referencing another user device', async () => {
    const owner = await createUser();

    const anotherUser = await createUser();

    const device = await createDevice(owner.id);

    const now = new Date();

    const expiration = createSessionExpiration(now);

    await expect(
      prisma.session.create({
        data: {
          userId: anotherUser.id,
          deviceId: device.id,
          authenticatedAt: now,
          lastActivityAt: now,
          ...expiration,
        },
      }),
    ).rejects.toMatchObject({
      code: 'P2003',
    });

    expect(
      await prisma.session.count({
        where: {
          userId: anotherUser.id,
          deviceId: device.id,
        },
      }),
    ).toBe(0);
  });
});
