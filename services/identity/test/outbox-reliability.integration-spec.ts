import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import { Test } from '@nestjs/testing';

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

import { AppModule } from '../src/app.module.js';

import { OutboxStatus, UserStatus } from '../src/generated/prisma/enums.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { EmailService } from '../src/modules/email/email.service.js';

import { OutboxWorkerService } from '../src/modules/outbox/services/outbox-worker.service.js';

import { OutboxEncryptionService } from '../src/modules/outbox/services/outbox-encryption.service.js';

import {
  OUTBOX_EVENT_TYPE,
  OUTBOX_POLICY,
} from '../src/modules/outbox/constants/outbox.constants.js';

import { LeaseHeartbeat } from '../src/modules/outbox/utils/lease-heartbeat.util.js';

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
    throw new Error('Unsafe outbox reliability test environment');
  }
}

describe('Outbox reliability integration', () => {
  let app: INestApplication;

  let prisma: PrismaService;

  let config: ConfigService;

  let worker: OutboxWorkerService;

  let encryption: OutboxEncryptionService;

  const createdUserIds: string[] = [];

  const createdEventIds: string[] = [];

  const sendVerificationEmail = vi.fn(
    async (_email: string, _token: string): Promise<void> => {},
  );

  beforeAll(async () => {
    assertTestEnvironment();

    const module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(EmailService)
      .useValue({
        sendVerificationEmail,
      })
      .compile();

    app = module.createNestApplication();

    await app.init();

    prisma = app.get(PrismaService);

    config = app.get(ConfigService);

    worker = app.get(OutboxWorkerService);

    encryption = app.get(OutboxEncryptionService);

    const existingEvents = await prisma.outboxEvent.count();

    if (existingEvents !== 0) {
      throw new Error(
        'Reliability tests require an empty, isolated test outbox',
      );
    }
  });

  beforeEach(() => {
    sendVerificationEmail.mockReset();

    sendVerificationEmail.mockResolvedValue(undefined);
  });

  afterEach(async () => {
    vi.restoreAllMocks();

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

  async function createVerificationEvent(
    options: {
      attempts?: number;
    } = {},
  ) {
    const email = `outbox-${randomUUID()}@example.test`;

    const rawToken = 'integration-test-verification-token';

    const user = await prisma.user.create({
      data: {
        email,

        displayName: 'Pending learner',

        status: UserStatus.PENDING_VERIFICATION,
      },
    });

    createdUserIds.push(user.id);

    const verification = await prisma.verificationToken.create({
      data: {
        userId: user.id,

        tokenHash:
          randomUUID().replaceAll('-', '') + randomUUID().replaceAll('-', ''),

        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      },
    });

    const encryptedToken = encryption.encrypt(rawToken, verification.id);

    const event = await prisma.outboxEvent.create({
      data: {
        eventType: OUTBOX_EVENT_TYPE.EMAIL_VERIFICATION_REQUESTED,

        aggregateId: user.id,

        status: OutboxStatus.PENDING,

        attempts: options.attempts ?? 0,

        availableAt: new Date(Date.now() - 1000),

        payload: {
          verificationTokenId: verification.id,

          encryptedToken: {
            version: encryptedToken.version,

            iv: encryptedToken.iv,

            ciphertext: encryptedToken.ciphertext,

            authTag: encryptedToken.authTag,
          },
        },
      },
    });

    createdEventIds.push(event.id);

    return {
      user,
      verification,
      event,
      rawToken,
    };
  }

  async function getEvent(id: string) {
    return prisma.outboxEvent.findUniqueOrThrow({
      where: {
        id,
      },
    });
  }

  async function claimEvent() {
    // White-box integration test of the
    // internal database ownership mechanism.
    const claimed = await worker['claimNext']();

    if (!claimed) {
      throw new Error('Expected an eligible outbox event');
    }

    return claimed;
  }

  async function expireLease(eventId: string): Promise<void> {
    await prisma.$executeRaw`
      UPDATE outbox_events
      SET
        locked_until =
          clock_timestamp() -
          INTERVAL '1 second'
      WHERE id = ${eventId}::uuid
    `;
  }

  it('publishes an event after successful email delivery', async () => {
    const fixture = await createVerificationEvent();

    expect(await worker.processOnce()).toBe(true);

    expect(sendVerificationEmail).toHaveBeenCalledExactlyOnceWith(
      fixture.user.email,
      fixture.rawToken,
    );

    const updated = await getEvent(fixture.event.id);

    expect(updated.status).toBe(OutboxStatus.PUBLISHED);

    expect(updated.attempts).toBe(1);

    expect(updated.publishedAt).not.toBeNull();

    expect(updated.lockId).toBeNull();

    expect(updated.lockedUntil).toBeNull();

    expect(updated.payload).toEqual({});
  });

  it('preserves encrypted payload after a retryable email failure', async () => {
    const fixture = await createVerificationEvent();

    sendVerificationEmail.mockRejectedValueOnce(
      new Error('Simulated SMTP failure'),
    );

    const startedAt = Date.now();

    expect(await worker.processOnce()).toBe(true);

    const completedAt = Date.now();

    const updated = await getEvent(fixture.event.id);

    expect(updated.status).toBe(OutboxStatus.PENDING);

    expect(updated.attempts).toBe(1);

    expect(updated.payload).toEqual(fixture.event.payload);

    expect(updated.lockId).toBeNull();

    expect(updated.lockedUntil).toBeNull();

    expect(updated.publishedAt).toBeNull();

    expect(updated.lastError).toBe('Email event processing failed');

    // Allow a small local clock difference.
    const clockToleranceMs = 1000;

    expect(updated.availableAt.getTime()).toBeGreaterThanOrEqual(
      startedAt + OUTBOX_POLICY.initialRetryDelayMs / 2 - clockToleranceMs,
    );

    expect(updated.availableAt.getTime()).toBeLessThanOrEqual(
      completedAt + OUTBOX_POLICY.initialRetryDelayMs + clockToleranceMs,
    );
  });

  it('marks the final failed attempt as terminal and removes secrets', async () => {
    const fixture = await createVerificationEvent({
      attempts: OUTBOX_POLICY.maximumAttempts - 1,
    });

    sendVerificationEmail.mockRejectedValueOnce(
      new Error('Simulated SMTP failure'),
    );

    expect(await worker.processOnce()).toBe(true);

    const updated = await getEvent(fixture.event.id);

    expect(updated.status).toBe(OutboxStatus.FAILED);

    expect(updated.attempts).toBe(OUTBOX_POLICY.maximumAttempts);

    expect(updated.payload).toEqual({});

    expect(updated.lockId).toBeNull();

    expect(updated.lockedUntil).toBeNull();

    expect(await worker.processOnce()).toBe(false);
  });

  it('renews an active PostgreSQL processing lease', async () => {
    const fixture = await createVerificationEvent();

    const claimed = await claimEvent();

    // Shorten the existing lease so that
    // renewal can be verified immediately.
    await prisma.$executeRaw`
      UPDATE outbox_events
      SET
        locked_until =
          clock_timestamp() +
          INTERVAL '10 seconds'
      WHERE id = ${fixture.event.id}::uuid
    `;

    const before = await getEvent(fixture.event.id);

    expect(await worker['renewLease'](claimed)).toBe(true);

    const after = await getEvent(fixture.event.id);

    expect(after.lockId).toBe(claimed.lockId);

    expect(after.attempts).toBe(1);

    expect(after.lockedUntil!.getTime()).toBeGreaterThan(
      before.lockedUntil!.getTime(),
    );
  });

  it('rejects renewal of an expired lease', async () => {
    const fixture = await createVerificationEvent();

    const claimed = await claimEvent();

    await expireLease(fixture.event.id);

    const before = await getEvent(fixture.event.id);

    expect(await worker['renewLease'](claimed)).toBe(false);

    const after = await getEvent(fixture.event.id);

    expect(after.lockedUntil).toEqual(before.lockedUntil);
  });

  it('renews a real database lease through the heartbeat utility', async () => {
    const fixture = await createVerificationEvent();

    const claimed = await claimEvent();

    await prisma.$executeRaw`
      UPDATE outbox_events
      SET
        locked_until =
          clock_timestamp() +
          INTERVAL '10 seconds'
      WHERE id = ${fixture.event.id}::uuid
    `;

    const before = await getEvent(fixture.event.id);

    const renewal = createDeferred<boolean>();

    const heartbeat = new LeaseHeartbeat({
      intervalMs: 20,

      renew: async () => {
        try {
          const result = await worker['renewLease'](claimed);

          renewal.resolve(result);

          return result;
        } catch (error) {
          renewal.reject(error);

          throw error;
        }
      },
    });

    heartbeat.start();

    try {
      expect(await renewal.promise).toBe(true);
    } finally {
      await heartbeat.stop();
    }

    const after = await getEvent(fixture.event.id);

    expect(after.lockedUntil!.getTime()).toBeGreaterThan(
      before.lockedUntil!.getTime(),
    );

    expect(heartbeat.hasLostOwnership()).toBe(false);
  });

  it('recovers an event abandoned by a crashed worker', async () => {
    const fixture = await createVerificationEvent();

    const workerA = await claimEvent();

    await expireLease(fixture.event.id);

    const workerB = await claimEvent();

    expect(workerB.event.id).toBe(workerA.event.id);

    expect(workerB.lockId).not.toBe(workerA.lockId);

    expect(workerB.event.attempts).toBe(2);

    expect(await worker['renewLease'](workerA)).toBe(false);

    expect(await worker['renewLease'](workerB)).toBe(true);
  });

  it('prevents a stale worker from publishing another worker event', async () => {
    const fixture = await createVerificationEvent();

    const workerA = await claimEvent();

    await expireLease(fixture.event.id);

    const workerB = await claimEvent();

    const before = await getEvent(fixture.event.id);

    await worker['markPublished'](workerA);

    const after = await getEvent(fixture.event.id);

    expect(after).toEqual(before);

    expect(after.status).toBe(OutboxStatus.PROCESSING);

    expect(after.lockId).toBe(workerB.lockId);

    await worker['markPublished'](workerB);

    const published = await getEvent(fixture.event.id);

    expect(published.status).toBe(OutboxStatus.PUBLISHED);

    expect(published.payload).toEqual({});
  });

  it('prevents a stale worker from scheduling a retry', async () => {
    const fixture = await createVerificationEvent();

    const workerA = await claimEvent();

    await expireLease(fixture.event.id);

    const workerB = await claimEvent();

    const before = await getEvent(fixture.event.id);

    await worker['markFailedOrRetry'](workerA);

    const after = await getEvent(fixture.event.id);

    expect(after).toEqual(before);

    expect(after.lockId).toBe(workerB.lockId);

    expect(after.payload).toEqual(fixture.event.payload);
  });

  it('rejects finalization after lease expiration even without another owner', async () => {
    const fixture = await createVerificationEvent();

    const claimed = await claimEvent();

    await expireLease(fixture.event.id);

    const before = await getEvent(fixture.event.id);

    await worker['markPublished'](claimed);

    await worker['markFailedOrRetry'](claimed);

    const after = await getEvent(fixture.event.id);

    expect(after).toEqual(before);

    expect(after.status).toBe(OutboxStatus.PROCESSING);
  });

  it('leaves an event recoverable when email succeeds but finalization fails', async () => {
    const fixture = await createVerificationEvent();

    const publishSpy = vi
      .spyOn(worker, 'markPublished' as never)
      .mockRejectedValueOnce(
        new Error('Simulated database finalization failure') as never,
      );

    try {
      await expect(worker.processOnce()).rejects.toThrow(
        'Simulated database finalization failure',
      );
    } finally {
      publishSpy.mockRestore();
    }

    expect(sendVerificationEmail).toHaveBeenCalledTimes(1);

    const updated = await getEvent(fixture.event.id);

    expect(updated.status).toBe(OutboxStatus.PROCESSING);

    expect(updated.attempts).toBe(1);

    expect(updated.lockId).not.toBeNull();

    expect(updated.payload).toEqual(fixture.event.payload);

    await expireLease(fixture.event.id);

    expect(await worker.processOnce()).toBe(true);

    // Demonstrates the unavoidable duplicate
    // delivery window with ordinary SMTP.
    expect(sendVerificationEmail).toHaveBeenCalledTimes(2);

    const recovered = await getEvent(fixture.event.id);

    expect(recovered.status).toBe(OutboxStatus.PUBLISHED);

    expect(recovered.attempts).toBe(2);

    expect(recovered.payload).toEqual({});
  });

  it('does not publish when ownership changes during email delivery', async () => {
    const fixture = await createVerificationEvent();

    const emailStarted = createDeferred<void>();

    const emailCompleted = createDeferred<void>();

    sendVerificationEmail.mockImplementationOnce(async () => {
      emailStarted.resolve(undefined);

      await emailCompleted.promise;
    });

    const processing = worker.processOnce();

    try {
      await Promise.race([
        emailStarted.promise,

        processing.then(() => {
          throw new Error('Worker completed before email started');
        }),
      ]);

      await expireLease(fixture.event.id);

      const newOwner = await claimEvent();

      emailCompleted.resolve(undefined);

      expect(await processing).toBe(true);

      const updated = await getEvent(fixture.event.id);

      expect(updated.status).toBe(OutboxStatus.PROCESSING);

      expect(updated.lockId).toBe(newOwner.lockId);

      expect(updated.attempts).toBe(2);

      expect(updated.payload).toEqual(fixture.event.payload);
    } finally {
      emailCompleted.resolve(undefined);

      await processing;
    }
  });

  it('waits for active scheduled processing during shutdown', async () => {
    const fixture = await createVerificationEvent();

    const emailStarted = createDeferred<void>();

    const emailCompleted = createDeferred<void>();

    sendVerificationEmail.mockImplementationOnce(async () => {
      emailStarted.resolve(undefined);

      await emailCompleted.promise;
    });

    const workerConfig = new ConfigService({
      OUTBOX_WORKER_ENABLED: true,

      OUTBOX_POLL_INTERVAL_MS: 10,
    });

    const scheduledWorker = new OutboxWorkerService(
      prisma,
      workerConfig,
      app.get(EmailService),
      encryption,
    );

    // Override only this manually constructed
    // worker's configuration.
    vi.spyOn(workerConfig, 'getOrThrow').mockImplementation(((key: string) => {
      if (key === 'OUTBOX_WORKER_ENABLED') {
        return true;
      }

      if (key === 'OUTBOX_POLL_INTERVAL_MS') {
        return 10;
      }

      return config.getOrThrow(key);
    }) as typeof workerConfig.getOrThrow);

    let shutdownCompleted = false;

    scheduledWorker.onModuleInit();

    try {
      await emailStarted.promise;

      const shuttingDown = scheduledWorker.onModuleDestroy().then(() => {
        shutdownCompleted = true;
      });

      await Promise.resolve();

      expect(shutdownCompleted).toBe(false);

      emailCompleted.resolve(undefined);

      await shuttingDown;

      expect(shutdownCompleted).toBe(true);

      const updated = await getEvent(fixture.event.id);

      expect(updated.status).toBe(OutboxStatus.PUBLISHED);

      expect(await scheduledWorker.processOnce()).toBe(false);
    } finally {
      emailCompleted.resolve(undefined);

      await scheduledWorker.onModuleDestroy();
    }
  });
});
