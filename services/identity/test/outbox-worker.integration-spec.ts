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

import { OutboxStatus } from '../src/generated/prisma/enums.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { OutboxWorkerService } from '../src/modules/outbox/services/outbox-worker.service.js';

import {
  OUTBOX_EVENT_TYPE,
  OUTBOX_POLICY,
} from '../src/modules/outbox/constants/outbox.constants.js';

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
    throw new Error('Unsafe outbox test environment');
  }
}

describe('OutboxWorkerService integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let worker: OutboxWorkerService;

  const createdEventIds: string[] = [];

  async function resetTestOutbox(): Promise<void> {
    // Validate the environment before destructive operations.
    assertTestEnvironment();

    // Verify the actual connected database as well.
    const databases = await prisma.$queryRaw<{ database: string }[]>`
      SELECT current_database() AS database
    `;

    if (databases[0]?.database !== 'identity_test_db') {
      throw new Error('Refusing to reset a non-test database');
    }

    // Explicit opt-in is required because this removes
    // all outbox records from the disposable test database.
    if (process.env.ALLOW_TEST_OUTBOX_RESET !== 'true') {
      throw new Error(
        'Set ALLOW_TEST_OUTBOX_RESET=true for the disposable test database',
      );
    }

    await prisma.outboxEvent.deleteMany();
  }

  beforeAll(async () => {
    assertTestEnvironment();

    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = module.createNestApplication();

    await app.init();

    prisma = app.get(PrismaService);

    worker = app.get(OutboxWorkerService);

    // Remove leftover test fixtures.
    await resetTestOutbox();
  });

  beforeEach(async () => {
    // Ensure every test starts with a clean outbox.
    await resetTestOutbox();

    createdEventIds.length = 0;
  });

  afterEach(async () => {
    if (prisma && createdEventIds.length > 0) {
      await prisma.outboxEvent.deleteMany({
        where: {
          id: {
            in: createdEventIds,
          },
        },
      });

      createdEventIds.length = 0;
    }
  });

  afterAll(async () => {
    await app?.close();
  });

  async function createEvent(
    options: {
      status?: OutboxStatus;
      attempts?: number;
      availableAt?: Date;
      lockedUntil?: Date;
    } = {},
  ) {
    const event = await prisma.outboxEvent.create({
      data: {
        eventType: OUTBOX_EVENT_TYPE.EMAIL_VERIFICATION_REQUESTED,

        aggregateId: randomUUID(),

        status: options.status ?? OutboxStatus.PENDING,

        attempts: options.attempts ?? 0,

        availableAt: options.availableAt ?? new Date(Date.now() - 1000),

        lockedUntil: options.lockedUntil ?? null,

        lockId:
          options.status === OutboxStatus.PROCESSING ? randomUUID() : null,

        payload: {
          // Reference a nonexistent verification token.
          // The worker safely skips email delivery.
          verificationTokenId: randomUUID(),

          encryptedToken: {
            version: 1,
            iv: 'unused-test-value',
            ciphertext: 'unused-test-value',
            authTag: 'unused-test-value',
          },
        },
      },
    });

    createdEventIds.push(event.id);

    return event;
  }

  it('returns false when no event is available', async () => {
    expect(await worker.processOnce()).toBe(false);
  });

  it('claims and processes an eligible event', async () => {
    const event = await createEvent();

    expect(await worker.processOnce()).toBe(true);

    const updated = await prisma.outboxEvent.findUniqueOrThrow({
      where: {
        id: event.id,
      },
    });

    expect(updated.status).toBe(OutboxStatus.PUBLISHED);
    expect(updated.attempts).toBe(1);
    expect(updated.lockId).toBeNull();
    expect(updated.lockedUntil).toBeNull();
    expect(updated.payload).toEqual({});
  });

  it('does not claim a future event', async () => {
    const event = await createEvent({
      availableAt: new Date(Date.now() + 60_000),
    });

    expect(await worker.processOnce()).toBe(false);

    const updated = await prisma.outboxEvent.findUniqueOrThrow({
      where: {
        id: event.id,
      },
    });

    expect(updated.status).toBe(OutboxStatus.PENDING);
    expect(updated.attempts).toBe(0);
  });

  it('does not claim an event with an active lease', async () => {
    const event = await createEvent({
      status: OutboxStatus.PROCESSING,
      attempts: 1,
      lockedUntil: new Date(Date.now() + 60_000),
    });

    expect(await worker.processOnce()).toBe(false);

    const updated = await prisma.outboxEvent.findUniqueOrThrow({
      where: {
        id: event.id,
      },
    });

    expect(updated.status).toBe(OutboxStatus.PROCESSING);
    expect(updated.attempts).toBe(1);
    expect(updated.lockId).toBe(event.lockId);
  });

  it('allows only one successful claim for one event', async () => {
    const event = await createEvent();

    const results = await Promise.all([
      worker.processOnce(),
      worker.processOnce(),
    ]);

    expect(results.filter((result) => result === true)).toHaveLength(1);

    const updated = await prisma.outboxEvent.findUniqueOrThrow({
      where: {
        id: event.id,
      },
    });

    expect(updated.status).toBe(OutboxStatus.PUBLISHED);
    expect(updated.attempts).toBe(1);
  });

  it('processes different events concurrently', async () => {
    const first = await createEvent();
    const second = await createEvent();

    const results = await Promise.all([
      worker.processOnce(),
      worker.processOnce(),
    ]);

    expect(results).toEqual([true, true]);

    const events = await prisma.outboxEvent.findMany({
      where: {
        id: {
          in: [first.id, second.id],
        },
      },
    });

    expect(events).toHaveLength(2);

    for (const event of events) {
      expect(event.status).toBe(OutboxStatus.PUBLISHED);
      expect(event.attempts).toBe(1);
    }
  });

  it('skips a row locked by another transaction', async () => {
    const first = await createEvent({
      availableAt: new Date(Date.now() - 10_000),
    });

    const second = await createEvent({
      availableAt: new Date(Date.now() - 5000),
    });

    let releaseLock!: () => void;
    let notifyLocked!: () => void;

    const release = new Promise<void>((resolve) => {
      releaseLock = resolve;
    });

    const locked = new Promise<void>((resolve) => {
      notifyLocked = resolve;
    });

    const holdingTransaction = prisma.$transaction(
      async (transaction) => {
        await transaction.$queryRaw`
          SELECT id
          FROM outbox_events
          WHERE id = ${first.id}::uuid
          FOR UPDATE
        `;

        notifyLocked();

        await release;
      },
      {
        maxWait: 2000,
        timeout: 10_000,
      },
    );

    try {
      await Promise.race([
        locked,
        holdingTransaction.then(() => {
          throw new Error('Lock transaction ended unexpectedly');
        }),
      ]);

      expect(await worker.processOnce()).toBe(true);

      const processed = await prisma.outboxEvent.findUniqueOrThrow({
        where: {
          id: second.id,
        },
      });

      expect(processed.status).toBe(OutboxStatus.PUBLISHED);
      expect(processed.attempts).toBe(1);
    } finally {
      releaseLock();

      await holdingTransaction;
    }

    const remaining = await prisma.outboxEvent.findUniqueOrThrow({
      where: {
        id: first.id,
      },
    });

    expect(remaining.status).toBe(OutboxStatus.PENDING);
    expect(remaining.attempts).toBe(0);

    expect(await worker.processOnce()).toBe(true);
  });

  it('recovers an event with an expired processing lease', async () => {
    const event = await createEvent({
      status: OutboxStatus.PROCESSING,
      attempts: 1,
      lockedUntil: new Date(Date.now() - 1000),
    });

    expect(await worker.processOnce()).toBe(true);

    const updated = await prisma.outboxEvent.findUniqueOrThrow({
      where: {
        id: event.id,
      },
    });

    expect(updated.status).toBe(OutboxStatus.PUBLISHED);
    expect(updated.attempts).toBe(2);
    expect(updated.lockId).toBeNull();
  });

  it('marks an expired exhausted event as failed', async () => {
    const event = await createEvent({
      status: OutboxStatus.PROCESSING,
      attempts: OUTBOX_POLICY.maximumAttempts,
      lockedUntil: new Date(Date.now() - 1000),
    });

    expect(await worker.processOnce()).toBe(false);

    const updated = await prisma.outboxEvent.findUniqueOrThrow({
      where: {
        id: event.id,
      },
    });

    expect(updated.status).toBe(OutboxStatus.FAILED);
    expect(updated.attempts).toBe(OUTBOX_POLICY.maximumAttempts);
    expect(updated.lockId).toBeNull();
    expect(updated.lockedUntil).toBeNull();
    expect(updated.payload).toEqual({});
  });
});
