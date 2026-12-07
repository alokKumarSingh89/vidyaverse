import { randomBytes, randomUUID, createHash } from 'node:crypto';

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

import { OUTBOX_ERROR_CODE } from '../src/modules/outbox/errors/outbox-processing.error.js';

import { LeaseHeartbeat } from '../src/modules/outbox/utils/lease-heartbeat.util.js';

import { createDeferred } from './helpers/deferred.js';

import { PasswordResetDeliveryService } from '../src/modules/outbox/services/password-reset-delivery.service.js';

type WorkerInternals = {
  markPublished: (
    claimed: Parameters<OutboxWorkerService['markPublished']>[0],
  ) => Promise<void>;
};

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

      eventType?: string;

      expired?: boolean;
    } = {},
  ) {
    const email = `outbox-${randomUUID()}@example.test`;

    const rawToken = randomBytes(32).toString('base64url');

    const tokenHash = createHash('sha256').update(rawToken).digest('hex');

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

        tokenHash,

        expiresAt: new Date(
          options.expired ? Date.now() - 60_000 : Date.now() + 30 * 60_000,
        ),
      },
    });

    const encryptedToken = encryption.encrypt(rawToken, verification.id);

    const event = await prisma.outboxEvent.create({
      data: {
        eventType:
          options.eventType ?? OUTBOX_EVENT_TYPE.EMAIL_VERIFICATION_REQUESTED,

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

  async function makeEventAvailable(eventId: string): Promise<void> {
    await prisma.$executeRaw`
      UPDATE outbox_events
      SET
        available_at =
          clock_timestamp() -
          INTERVAL '1 second'
      WHERE id = ${eventId}::uuid
        AND status = 'PENDING'
    `;
  }

  // -----------------------------------
  // Successful processing
  // -----------------------------------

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

    expect(updated.lastError).toBeNull();

    expect(updated.payload).toEqual({});
  });

  // -----------------------------------
  // Transient failures
  // -----------------------------------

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

    expect(updated.lastError).toBe(OUTBOX_ERROR_CODE.SMTP_UNKNOWN_FAILURE);

    const clockToleranceMs = 1000;

    expect(updated.availableAt.getTime()).toBeGreaterThanOrEqual(
      startedAt + OUTBOX_POLICY.initialRetryDelayMs / 2 - clockToleranceMs,
    );

    expect(updated.availableAt.getTime()).toBeLessThanOrEqual(
      completedAt + OUTBOX_POLICY.initialRetryDelayMs + clockToleranceMs,
    );
  });

  it('retries a temporary SMTP response', async () => {
    const fixture = await createVerificationEvent();

    sendVerificationEmail.mockRejectedValueOnce({
      responseCode: 421,

      message: 'Temporary provider outage',
    });

    await worker.processOnce();

    const updated = await getEvent(fixture.event.id);

    expect(updated.status).toBe(OutboxStatus.PENDING);

    expect(updated.attempts).toBe(1);

    expect(updated.lastError).toBe(OUTBOX_ERROR_CODE.SMTP_TEMPORARY_FAILURE);

    expect(updated.payload).toEqual(fixture.event.payload);
  });

  it('retries a network timeout', async () => {
    const fixture = await createVerificationEvent();

    sendVerificationEmail.mockRejectedValueOnce({
      code: 'ETIMEDOUT',
    });

    await worker.processOnce();

    const updated = await getEvent(fixture.event.id);

    expect(updated.status).toBe(OutboxStatus.PENDING);

    expect(updated.lastError).toBe(OUTBOX_ERROR_CODE.SMTP_NETWORK_FAILURE);

    expect(updated.payload).toEqual(fixture.event.payload);
  });

  it('successfully processes an event after a transient failure', async () => {
    const fixture = await createVerificationEvent();

    sendVerificationEmail.mockRejectedValueOnce({
      responseCode: 451,
    });

    await worker.processOnce();

    await makeEventAvailable(fixture.event.id);

    await worker.processOnce();

    const updated = await getEvent(fixture.event.id);

    expect(updated.status).toBe(OutboxStatus.PUBLISHED);

    expect(updated.attempts).toBe(2);

    expect(updated.lastError).toBeNull();

    expect(updated.payload).toEqual({});

    expect(sendVerificationEmail).toHaveBeenCalledTimes(2);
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

    expect(updated.lastError).toBe(OUTBOX_ERROR_CODE.SMTP_UNKNOWN_FAILURE);

    expect(updated.payload).toEqual({});

    expect(updated.lockId).toBeNull();

    expect(updated.lockedUntil).toBeNull();

    expect(await worker.processOnce()).toBe(false);
  });

  // -----------------------------------
  // Permanent failures
  // -----------------------------------

  it('immediately fails a permanent SMTP rejection', async () => {
    const fixture = await createVerificationEvent();

    sendVerificationEmail.mockRejectedValueOnce({
      responseCode: 550,

      message: 'Recipient rejected',
    });

    await worker.processOnce();

    const updated = await getEvent(fixture.event.id);

    expect(updated.status).toBe(OutboxStatus.FAILED);

    expect(updated.attempts).toBe(1);

    expect(updated.lastError).toBe(OUTBOX_ERROR_CODE.SMTP_PERMANENT_FAILURE);

    expect(updated.payload).toEqual({});

    expect(updated.lockId).toBeNull();

    expect(updated.lockedUntil).toBeNull();

    expect(await worker.processOnce()).toBe(false);

    expect(sendVerificationEmail).toHaveBeenCalledTimes(1);
  });

  it('immediately fails unsupported event types', async () => {
    const fixture = await createVerificationEvent({
      eventType: 'identity.unsupported.event.v1',
    });

    await worker.processOnce();

    const updated = await getEvent(fixture.event.id);

    expect(updated.status).toBe(OutboxStatus.FAILED);

    expect(updated.attempts).toBe(1);

    expect(updated.lastError).toBe(OUTBOX_ERROR_CODE.UNSUPPORTED_EVENT_TYPE);

    expect(updated.payload).toEqual({});

    expect(sendVerificationEmail).not.toHaveBeenCalled();
  });

  it('immediately fails malformed event payloads', async () => {
    const fixture = await createVerificationEvent();

    await prisma.outboxEvent.update({
      where: {
        id: fixture.event.id,
      },

      data: {
        payload: {
          invalid: true,
        },
      },
    });

    await worker.processOnce();

    const updated = await getEvent(fixture.event.id);

    expect(updated.status).toBe(OutboxStatus.FAILED);

    expect(updated.attempts).toBe(1);

    expect(updated.lastError).toBe(OUTBOX_ERROR_CODE.INVALID_EVENT_PAYLOAD);

    expect(updated.payload).toEqual({});

    expect(sendVerificationEmail).not.toHaveBeenCalled();
  });

  it('rejects invalid verification token identifiers', async () => {
    const fixture = await createVerificationEvent();

    const encryptedToken = encryption.encrypt(
      fixture.rawToken,
      fixture.verification.id,
    );

    await prisma.outboxEvent.update({
      where: {
        id: fixture.event.id,
      },

      data: {
        payload: {
          verificationTokenId: 'not-a-valid-uuid',

          encryptedToken: {
            version: encryptedToken.version,

            iv: encryptedToken.iv,

            ciphertext: encryptedToken.ciphertext,

            authTag: encryptedToken.authTag,
          },
        },
      },
    });

    await worker.processOnce();

    const updated = await getEvent(fixture.event.id);

    expect(updated.status).toBe(OutboxStatus.FAILED);

    expect(updated.lastError).toBe(OUTBOX_ERROR_CODE.INVALID_EVENT_PAYLOAD);

    expect(updated.payload).toEqual({});

    expect(sendVerificationEmail).not.toHaveBeenCalled();
  });

  it('does not persist sensitive provider error messages', async () => {
    const fixture = await createVerificationEvent();

    sendVerificationEmail.mockRejectedValueOnce({
      responseCode: 550,

      message: `Rejected ${fixture.user.email}`,

      response: `Sensitive token: ${fixture.rawToken}`,
    });

    await worker.processOnce();

    const updated = await getEvent(fixture.event.id);

    expect(updated.lastError).toBe(OUTBOX_ERROR_CODE.SMTP_PERMANENT_FAILURE);

    expect(updated.lastError).not.toContain(fixture.user.email!);

    expect(updated.lastError).not.toContain(fixture.rawToken);
  });

  // -----------------------------------
  // Infrastructure failures
  // -----------------------------------

  it('preserves processing state after SMTP authentication failure', async () => {
    const fixture = await createVerificationEvent();

    sendVerificationEmail.mockRejectedValueOnce({
      code: 'EAUTH',

      responseCode: 535,
    });

    await worker.processOnce();

    const updated = await getEvent(fixture.event.id);

    expect(updated.status).toBe(OutboxStatus.PROCESSING);

    expect(updated.attempts).toBe(1);

    expect(updated.lastError).toBe(
      OUTBOX_ERROR_CODE.SMTP_CONFIGURATION_FAILURE,
    );

    expect(updated.lockId).not.toBeNull();

    expect(updated.lockedUntil).not.toBeNull();

    expect(updated.payload).toEqual(fixture.event.payload);

    expect(await worker.processOnce()).toBe(false);
  });

  it('recovers after SMTP configuration is repaired', async () => {
    const fixture = await createVerificationEvent();

    sendVerificationEmail.mockRejectedValueOnce({
      code: 'EAUTH',

      responseCode: 535,
    });

    await worker.processOnce();

    await expireLease(fixture.event.id);

    await worker.processOnce();

    const updated = await getEvent(fixture.event.id);

    expect(updated.status).toBe(OutboxStatus.PUBLISHED);

    expect(updated.attempts).toBe(2);

    expect(updated.lastError).toBeNull();

    expect(updated.payload).toEqual({});
  });

  it('preserves encrypted payload when token decryption fails', async () => {
    const fixture = await createVerificationEvent();

    const decryptSpy = vi
      .spyOn(encryption, 'decrypt')
      .mockImplementationOnce(() => {
        throw new Error('Simulated encryption key mismatch');
      });

    try {
      await worker.processOnce();
    } finally {
      decryptSpy.mockRestore();
    }

    const updated = await getEvent(fixture.event.id);

    expect(updated.status).toBe(OutboxStatus.PROCESSING);

    expect(updated.lastError).toBe(OUTBOX_ERROR_CODE.TOKEN_DECRYPTION_FAILED);

    expect(updated.payload).toEqual(fixture.event.payload);

    expect(sendVerificationEmail).not.toHaveBeenCalled();
  });

  it('preserves processing state after a database lookup failure', async () => {
    const fixture = await createVerificationEvent();

    const lookupSpy = vi
      .spyOn(prisma.verificationToken, 'findUnique')
      .mockRejectedValueOnce(new Error('Simulated database lookup failure'));

    try {
      await worker.processOnce();
    } finally {
      lookupSpy.mockRestore();
    }

    const updated = await getEvent(fixture.event.id);

    expect(updated.status).toBe(OutboxStatus.PROCESSING);

    expect(updated.lastError).toBe(OUTBOX_ERROR_CODE.DATABASE_UNAVAILABLE);

    expect(updated.payload).toEqual(fixture.event.payload);

    expect(sendVerificationEmail).not.toHaveBeenCalled();
  });

  it('fails exhausted infrastructure events after lease expiration', async () => {
    const fixture = await createVerificationEvent({
      attempts: OUTBOX_POLICY.maximumAttempts - 1,
    });

    sendVerificationEmail.mockRejectedValueOnce({
      code: 'EAUTH',

      responseCode: 535,
    });

    await worker.processOnce();

    const processing = await getEvent(fixture.event.id);

    expect(processing.status).toBe(OutboxStatus.PROCESSING);

    await expireLease(fixture.event.id);

    expect(await worker.processOnce()).toBe(false);

    const updated = await getEvent(fixture.event.id);

    expect(updated.status).toBe(OutboxStatus.FAILED);

    expect(updated.attempts).toBe(OUTBOX_POLICY.maximumAttempts);

    expect(updated.lastError).toBe(
      OUTBOX_ERROR_CODE.SMTP_CONFIGURATION_FAILURE,
    );

    expect(updated.payload).toEqual({});

    expect(updated.lockId).toBeNull();

    expect(updated.lockedUntil).toBeNull();
  });

  // -----------------------------------
  // Obsolete events
  // -----------------------------------

  it('completes expired verification events without sending email', async () => {
    const fixture = await createVerificationEvent({
      expired: true,
    });

    await worker.processOnce();

    const updated = await getEvent(fixture.event.id);

    expect(updated.status).toBe(OutboxStatus.PUBLISHED);

    expect(updated.lastError).toBeNull();

    expect(updated.payload).toEqual({});

    expect(sendVerificationEmail).not.toHaveBeenCalled();
  });

  it('completes revoked verification events without sending email', async () => {
    const fixture = await createVerificationEvent();

    await prisma.verificationToken.update({
      where: {
        id: fixture.verification.id,
      },

      data: {
        revokedAt: new Date(),
      },
    });

    await worker.processOnce();

    const updated = await getEvent(fixture.event.id);

    expect(updated.status).toBe(OutboxStatus.PUBLISHED);

    expect(updated.payload).toEqual({});

    expect(sendVerificationEmail).not.toHaveBeenCalled();
  });

  // -----------------------------------
  // Lease renewal
  // -----------------------------------

  it('renews an active PostgreSQL processing lease', async () => {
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

  // -----------------------------------
  // Ownership protection
  // -----------------------------------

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

  // -----------------------------------
  // Finalization failure
  // -----------------------------------

  it('leaves an event recoverable when email succeeds but finalization fails', async () => {
    const fixture = await createVerificationEvent();

    // Strongly typed test-only interface.
    // No `as never` assertions.
    const workerInternals = worker as unknown as WorkerInternals;

    const publishSpy = vi
      .spyOn(workerInternals, 'markPublished')
      .mockRejectedValueOnce(
        new Error('Simulated database finalization failure'),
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

  // -----------------------------------
  // Graceful shutdown
  // -----------------------------------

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

    vi.spyOn(workerConfig, 'getOrThrow').mockImplementation(((key: string) => {
      if (key === 'OUTBOX_WORKER_ENABLED') {
        return true;
      }

      if (key === 'OUTBOX_POLL_INTERVAL_MS') {
        return 10;
      }

      return config.getOrThrow(key);
    }) as typeof workerConfig.getOrThrow);

    const emailService = {
      sendVerificationEmail,
      sendPasswordResetEmail: vi.fn().mockResolvedValue(undefined),
    } as unknown as EmailService;

    const passwordResetDelivery = new PasswordResetDeliveryService(
      prisma,
      emailService,
      encryption,
    );

    const scheduledWorker = new OutboxWorkerService(
      prisma,
      workerConfig,
      emailService,
      encryption,
      passwordResetDelivery,
    );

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
