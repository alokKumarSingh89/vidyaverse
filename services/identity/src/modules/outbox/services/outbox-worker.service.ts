import { randomUUID } from 'node:crypto';

import { Inject, Injectable, Logger } from '@nestjs/common';

import type { OnModuleInit, OnModuleDestroy } from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import { OutboxStatus, UserStatus } from '../../../generated/prisma/enums.js';

import type { OutboxEvent } from '../../../generated/prisma/client.js';

import { PrismaService } from '../../database/prisma.service.js';

import { EmailService } from '../../email/email.service.js';

import {
  OUTBOX_EVENT_TYPE,
  OUTBOX_POLICY,
} from '../constants/outbox.constants.js';

import { OutboxEncryptionService } from './outbox-encryption.service.js';

import type { EncryptedValue } from './outbox-encryption.service.js';

import { calculateRetryDelay } from '../utils/retry-delay.util.js';

import { LeaseHeartbeat } from '../utils/lease-heartbeat.util.js';

interface ClaimedEvent {
  event: OutboxEvent;

  lockId: string;
}

interface VerificationPayload {
  verificationTokenId: string;

  encryptedToken: EncryptedValue;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parsePayload(payload: unknown): VerificationPayload {
  if (
    !isRecord(payload) ||
    typeof payload.verificationTokenId !== 'string' ||
    !isRecord(payload.encryptedToken)
  ) {
    throw new Error('Invalid outbox payload');
  }

  const encrypted = payload.encryptedToken;

  if (
    encrypted.version !== 1 ||
    typeof encrypted.iv !== 'string' ||
    typeof encrypted.ciphertext !== 'string' ||
    typeof encrypted.authTag !== 'string'
  ) {
    throw new Error('Invalid encrypted token');
  }

  return {
    verificationTokenId: payload.verificationTokenId,

    encryptedToken: {
      version: 1,

      iv: encrypted.iv,

      ciphertext: encrypted.ciphertext,

      authTag: encrypted.authTag,
    },
  };
}

@Injectable()
export class OutboxWorkerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OutboxWorkerService.name);

  private timer?: ReturnType<typeof setTimeout>;

  private activeRun?: Promise<void>;

  private stopped = false;

  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(ConfigService)
    private readonly config: ConfigService,

    @Inject(EmailService)
    private readonly email: EmailService,

    @Inject(OutboxEncryptionService)
    private readonly encryption: OutboxEncryptionService,
  ) {}

  onModuleInit(): void {
    const enabled = this.config.getOrThrow<boolean>('OUTBOX_WORKER_ENABLED');

    if (!enabled) {
      return;
    }

    this.logger.log('Outbox worker started');

    this.schedule();
  }

  async onModuleDestroy(): Promise<void> {
    this.stopped = true;

    if (this.timer) {
      clearTimeout(this.timer);

      this.timer = undefined;
    }

    await this.activeRun;

    this.logger.log('Outbox worker stopped');
  }

  private schedule(): void {
    if (this.stopped) {
      return;
    }

    const interval = this.config.getOrThrow<number>('OUTBOX_POLL_INTERVAL_MS');

    this.timer = setTimeout(() => {
      this.activeRun = this.processOnce()
        .then(() => undefined)
        .catch(() => {
          this.logger.error('Outbox processing cycle failed');
        })
        .finally(() => {
          this.activeRun = undefined;

          this.schedule();
        });
    }, interval);
  }

  async processOnce(): Promise<boolean> {
    if (this.stopped) {
      return false;
    }

    await this.failExhaustedEvents();

    if (this.stopped) {
      return false;
    }

    const claimed = await this.claimNext();

    if (!claimed) {
      return false;
    }

    const heartbeat = new LeaseHeartbeat({
      intervalMs: OUTBOX_POLICY.heartbeatIntervalMs,

      renew: () => this.renewLease(claimed),
    });

    heartbeat.start();

    let dispatchSucceeded = false;

    try {
      await this.dispatch(claimed.event);

      dispatchSucceeded = true;
    } catch {
      this.logger.warn(`Outbox dispatch failed for event ${claimed.event.id}`);
    } finally {
      // Ensure no heartbeat remains active while
      // finalizing the processing result.
      await heartbeat.stop();
    }

    if (heartbeat.hasLostOwnership()) {
      this.logger.warn(
        `Outbox ownership unconfirmed for event ${claimed.event.id}`,
      );

      // Leave recovery to a future worker.
      return true;
    }

    // Database failures during finalization must not
    // be treated as ordinary SMTP delivery failures.
    if (dispatchSucceeded) {
      await this.markPublished(claimed);
    } else {
      await this.markFailedOrRetry(claimed);
    }

    return true;
  }

  private async failExhaustedEvents(): Promise<void> {
    await this.prisma.$executeRaw`
      WITH exhausted AS (
        SELECT id
        FROM outbox_events
        WHERE status = 'PROCESSING'
          AND locked_until <= clock_timestamp()
          AND attempts >= ${OUTBOX_POLICY.maximumAttempts}
        ORDER BY locked_until ASC, id ASC
        LIMIT 100
        FOR UPDATE SKIP LOCKED
      )
      UPDATE outbox_events AS event
      SET
        status = 'FAILED',
        lock_id = NULL,
        locked_until = NULL,
        payload = '{}'::jsonb,
        last_error = 'Processing attempts exhausted',
        updated_at = clock_timestamp()
      FROM exhausted
      WHERE event.id = exhausted.id
    `;
  }

  private async claimNext(): Promise<ClaimedEvent | null> {
    const lockId = randomUUID();

    const events = await this.prisma.$queryRaw<OutboxEvent[]>`
        WITH candidate AS (
          SELECT id
          FROM outbox_events
          WHERE attempts < ${OUTBOX_POLICY.maximumAttempts}
            AND (
              (
                status = 'PENDING'
                AND available_at <= clock_timestamp()
              )
              OR
              (
                status = 'PROCESSING'
                AND locked_until <= clock_timestamp()
              )
            )
          ORDER BY
            available_at ASC,
            created_at ASC,
            id ASC
          LIMIT 1
          FOR UPDATE SKIP LOCKED
        )
        UPDATE outbox_events AS event
        SET
          status = 'PROCESSING',
          lock_id = ${lockId}::uuid,
          locked_until =
            clock_timestamp() +
            (
              ${OUTBOX_POLICY.leaseDurationMs}::double precision
              * INTERVAL '1 millisecond'
            ),
          attempts = event.attempts + 1,
          updated_at = clock_timestamp()
        FROM candidate
        WHERE event.id = candidate.id
        RETURNING
          event.id,
          event.event_type AS "eventType",
          event.aggregate_id AS "aggregateId",
          event.payload,
          event.status,
          event.attempts,
          event.available_at AS "availableAt",
          event.locked_until AS "lockedUntil",
          event.lock_id AS "lockId",
          event.published_at AS "publishedAt",
          event.last_error AS "lastError",
          event.created_at AS "createdAt",
          event.updated_at AS "updatedAt"
      `;

    const event = events[0];

    if (!event) {
      return null;
    }

    return {
      event,

      lockId,
    };
  }

  private async renewLease(claimed: ClaimedEvent): Promise<boolean> {
    const updated = await this.prisma.$executeRaw`
      UPDATE outbox_events
      SET
        locked_until =
          clock_timestamp() +
          (
            ${OUTBOX_POLICY.leaseDurationMs}::double precision
            * INTERVAL '1 millisecond'
          ),
        updated_at = clock_timestamp()
      WHERE id = ${claimed.event.id}::uuid
        AND lock_id = ${claimed.lockId}::uuid
        AND status = 'PROCESSING'
        AND locked_until > clock_timestamp()
    `;

    return updated === 1;
  }

  private async dispatch(event: OutboxEvent): Promise<void> {
    if (event.eventType !== OUTBOX_EVENT_TYPE.EMAIL_VERIFICATION_REQUESTED) {
      throw new Error('Unsupported event type');
    }

    const payload = parsePayload(event.payload);

    const verification = await this.prisma.verificationToken.findUnique({
      where: {
        id: payload.verificationTokenId,
      },

      include: {
        user: true,
      },
    });

    if (
      !verification ||
      verification.userId !== event.aggregateId ||
      verification.consumedAt ||
      verification.revokedAt ||
      verification.expiresAt <= new Date() ||
      verification.user.status !== UserStatus.PENDING_VERIFICATION ||
      !verification.user.email
    ) {
      // Obsolete events require no email delivery.
      return;
    }

    const token = this.encryption.decrypt(
      payload.encryptedToken,

      payload.verificationTokenId,
    );

    await this.email.sendVerificationEmail(
      verification.user.email,

      token,
    );
  }

  private async markPublished(claimed: ClaimedEvent): Promise<void> {
    const updated = await this.prisma.$executeRaw`
      UPDATE outbox_events
      SET
        status = 'PUBLISHED',
        published_at = clock_timestamp(),
        lock_id = NULL,
        locked_until = NULL,
        last_error = NULL,
        payload = '{}'::jsonb,
        updated_at = clock_timestamp()
      WHERE id = ${claimed.event.id}::uuid
        AND lock_id = ${claimed.lockId}::uuid
        AND status = 'PROCESSING'
        AND locked_until > clock_timestamp()
    `;

    if (updated !== 1) {
      this.logger.warn(
        `Outbox publish skipped: ownership lost for event ${claimed.event.id}`,
      );
    }
  }

  private async markFailedOrRetry(claimed: ClaimedEvent): Promise<void> {
    const exhausted = claimed.event.attempts >= OUTBOX_POLICY.maximumAttempts;

    const retryDelayMs = exhausted
      ? 0
      : calculateRetryDelay(claimed.event.attempts);

    let updated: number;

    if (exhausted) {
      updated = await this.prisma.$executeRaw`
        UPDATE outbox_events
        SET
          status = 'FAILED',
          available_at = clock_timestamp(),
          lock_id = NULL,
          locked_until = NULL,
          last_error = 'Email event processing failed',
          payload = '{}'::jsonb,
          updated_at = clock_timestamp()
        WHERE id = ${claimed.event.id}::uuid
          AND lock_id = ${claimed.lockId}::uuid
          AND status = 'PROCESSING'
          AND locked_until > clock_timestamp()
      `;
    } else {
      updated = await this.prisma.$executeRaw`
        UPDATE outbox_events
        SET
          status = 'PENDING',
          available_at =
            clock_timestamp() +
            (
              ${retryDelayMs}::double precision
              * INTERVAL '1 millisecond'
            ),
          lock_id = NULL,
          locked_until = NULL,
          last_error = 'Email event processing failed',
          updated_at = clock_timestamp()
        WHERE id = ${claimed.event.id}::uuid
          AND lock_id = ${claimed.lockId}::uuid
          AND status = 'PROCESSING'
          AND locked_until > clock_timestamp()
      `;
    }

    if (updated !== 1) {
      this.logger.warn(
        `Outbox failure update skipped: ownership lost for event ${claimed.event.id}`,
      );

      return;
    }

    const status = exhausted ? OutboxStatus.FAILED : OutboxStatus.PENDING;

    this.logger.warn(
      `Outbox event ${claimed.event.id} transitioned to ${status}; attempt ${claimed.event.attempts}`,
    );
  }
}
