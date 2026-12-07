import { randomUUID } from 'node:crypto';

import { ConfigService } from '@nestjs/config';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { OutboxEvent } from '../../../generated/prisma/client.js';

import { OutboxStatus } from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import type { EmailService } from '../../email/email.service.js';

import { OUTBOX_EVENT_TYPE } from '../constants/outbox.constants.js';

import {
  OUTBOX_ERROR_CODE,
  OUTBOX_FAILURE_KIND,
  OutboxProcessingError,
} from '../errors/outbox-processing.error.js';

import { OutboxEncryptionService } from './outbox-encryption.service.js';

import type { PasswordResetDeliveryService } from './password-reset-delivery.service.js';

import { OutboxWorkerService } from './outbox-worker.service.js';

describe('OutboxWorkerService', () => {
  const prisma = {
    $queryRaw: vi.fn(),

    $executeRaw: vi.fn(),

    verificationToken: {
      findUnique: vi.fn(),
    },
  };

  const email = {
    sendVerificationEmail: vi.fn(),
  };

  const passwordResetDelivery = {
    deliver: vi.fn(),
  };

  const config = new ConfigService({
    OUTBOX_WORKER_ENABLED: false,

    OUTBOX_POLL_INTERVAL_MS: 2000,

    OUTBOX_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
  });

  const encryption = new OutboxEncryptionService(config);

  let worker: OutboxWorkerService;

  let event: OutboxEvent;

  function createEvent(): OutboxEvent {
    const now = new Date();

    return {
      id: randomUUID(),

      eventType: OUTBOX_EVENT_TYPE.PASSWORD_RESET_REQUESTED,

      aggregateId: randomUUID(),

      payload: {},

      status: OutboxStatus.PROCESSING,

      attempts: 1,

      availableAt: now,

      lockedUntil: new Date(now.getTime() + 120_000),

      lockId: randomUUID(),

      publishedAt: null,

      lastError: null,

      createdAt: now,

      updatedAt: now,
    };
  }

  beforeEach(() => {
    vi.resetAllMocks();

    event = createEvent();

    prisma.$queryRaw.mockResolvedValue([event]);

    prisma.$executeRaw.mockResolvedValue(1);

    passwordResetDelivery.deliver.mockResolvedValue(undefined);

    worker = new OutboxWorkerService(
      prisma as unknown as PrismaService,

      config,

      email as unknown as EmailService,

      encryption,

      passwordResetDelivery as unknown as PasswordResetDeliveryService,
    );
  });

  function executedSql(): string {
    return prisma.$executeRaw.mock.calls
      .map(([query]) => Array.from(query as TemplateStringsArray).join(' '))
      .join('\n');
  }

  it('returns false when no event is available', async () => {
    prisma.$queryRaw.mockResolvedValue([]);

    await expect(worker.processOnce()).resolves.toBe(false);

    expect(passwordResetDelivery.deliver).not.toHaveBeenCalled();
  });

  it('dispatches password reset events', async () => {
    await expect(worker.processOnce()).resolves.toBe(true);

    expect(passwordResetDelivery.deliver).toHaveBeenCalledExactlyOnceWith(
      event,
    );
  });

  it('does not use the verification email path for reset events', async () => {
    await worker.processOnce();

    expect(prisma.verificationToken.findUnique).not.toHaveBeenCalled();

    expect(email.sendVerificationEmail).not.toHaveBeenCalled();
  });

  it('marks successfully delivered events as published', async () => {
    await worker.processOnce();

    expect(executedSql()).toContain("status = 'PUBLISHED'");
  });

  it('clears sensitive payloads after successful delivery', async () => {
    await worker.processOnce();

    const publishCall = prisma.$executeRaw.mock.calls.find(([query]) =>
      Array.from(query as TemplateStringsArray)
        .join(' ')
        .includes("status = 'PUBLISHED'"),
    );

    expect(publishCall).toBeDefined();

    expect(
      Array.from(publishCall![0] as TemplateStringsArray).join(' '),
    ).toContain("payload = '{}'::jsonb");
  });

  it('retries temporary delivery failures', async () => {
    passwordResetDelivery.deliver.mockRejectedValue(
      new OutboxProcessingError(
        OUTBOX_FAILURE_KIND.TRANSIENT,

        OUTBOX_ERROR_CODE.SMTP_TEMPORARY_FAILURE,
      ),
    );

    await expect(worker.processOnce()).resolves.toBe(true);

    expect(executedSql()).toContain("status = 'PENDING'");

    expect(executedSql()).not.toContain("status = 'PUBLISHED'");
  });

  it('marks permanent delivery failures as failed', async () => {
    passwordResetDelivery.deliver.mockRejectedValue(
      new OutboxProcessingError(
        OUTBOX_FAILURE_KIND.PERMANENT,

        OUTBOX_ERROR_CODE.SMTP_PERMANENT_FAILURE,
      ),
    );

    await worker.processOnce();

    expect(executedSql()).not.toContain("status = 'PUBLISHED'");

    const finalCall = prisma.$executeRaw.mock.calls.at(-1)!;

    expect(
      Array.from(finalCall[0] as TemplateStringsArray).join(' '),
    ).toContain("status = 'FAILED'");
  });

  it('preserves processing state for infrastructure failures', async () => {
    passwordResetDelivery.deliver.mockRejectedValue(
      new OutboxProcessingError(
        OUTBOX_FAILURE_KIND.INFRASTRUCTURE,

        OUTBOX_ERROR_CODE.DATABASE_UNAVAILABLE,
      ),
    );

    await worker.processOnce();

    const finalCall = prisma.$executeRaw.mock.calls.at(-1)!;

    const sql = Array.from(finalCall[0] as TemplateStringsArray).join(' ');

    expect(sql).toContain('last_error');

    expect(sql).not.toContain("status = 'PUBLISHED'");

    expect(sql).not.toContain("payload = '{}'::jsonb");
  });

  it('rejects unsupported event types', async () => {
    event.eventType = 'unsupported.event.v1';

    await worker.processOnce();

    expect(passwordResetDelivery.deliver).not.toHaveBeenCalled();

    const finalCall = prisma.$executeRaw.mock.calls.at(-1)!;

    expect(finalCall).toContain(OUTBOX_ERROR_CODE.UNSUPPORTED_EVENT_TYPE);
  });

  it('does not process events after shutdown', async () => {
    await worker.onModuleDestroy();

    await expect(worker.processOnce()).resolves.toBe(false);

    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('does not automatically start when disabled', () => {
    worker.onModuleInit();

    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });
});
