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

import {
  OUTBOX_ERROR_CODE,
  OUTBOX_FAILURE_KIND,
  OutboxProcessingError,
} from '../errors/outbox-processing.error.js';

import type { OutboxFailure } from '../errors/outbox-processing.error.js';

import { calculateRetryDelay } from '../utils/retry-delay.util.js';

import { LeaseHeartbeat } from '../utils/lease-heartbeat.util.js';

import {
  classifyOutboxFailure,
  classifySmtpFailure,
} from '../utils/failure-classifier.util.js';

import { OutboxEncryptionService } from './outbox-encryption.service.js';

import type { EncryptedValue } from './outbox-encryption.service.js';

import { PasswordResetDeliveryService } from './password-reset-delivery.service.js';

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

function invalidPayload(): OutboxProcessingError {
  return new OutboxProcessingError(
    OUTBOX_FAILURE_KIND.PERMANENT,

    OUTBOX_ERROR_CODE.INVALID_EVENT_PAYLOAD,
  );
}

function parsePayload(payload: unknown): VerificationPayload {
  if (
    !isRecord(payload) ||
    typeof payload.verificationTokenId !== 'string' ||
    !isRecord(payload.encryptedToken)
  ) {
    throw invalidPayload();
  }

  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if (!uuidPattern.test(payload.verificationTokenId)) {
    throw invalidPayload();
  }

  const encrypted = payload.encryptedToken;

  if (
    encrypted.version !== 1 ||
    typeof encrypted.iv !== 'string' ||
    typeof encrypted.ciphertext !== 'string' ||
    typeof encrypted.authTag !== 'string' ||
    !encrypted.iv ||
    !encrypted.ciphertext ||
    !encrypted.authTag
  ) {
    throw invalidPayload();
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

    @Inject(PasswordResetDeliveryService)
    private readonly passwordResetDelivery: PasswordResetDeliveryService,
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

    let failure: OutboxFailure | undefined;

    try {
      await this.dispatch(claimed.event);
    } catch (error: unknown) {
      failure = classifyOutboxFailure(error);
    } finally {
      await heartbeat.stop();
    }

    if (heartbeat.hasLostOwnership()) {
      this.logger.warn(
        `Outbox ownership unconfirmed for event ${claimed.event.id}`,
      );

      return true;
    }

    if (!failure) {
      await this.markPublished(claimed);

      return true;
    }

    if (failure.kind === OUTBOX_FAILURE_KIND.INFRASTRUCTURE) {
      await this.recordInfrastructureFailure(claimed, failure);

      return true;
    }

    await this.markFailedOrRetry(claimed, failure);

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
        last_error = COALESCE(
          event.last_error,
          'PROCESSING_ATTEMPTS_EXHAUSTED'
        ),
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

  private async deliverStepUpOtp(event: OutboxEvent): Promise<void> {
    const payload = event.payload;

    if (
      !isRecord(payload) ||
      typeof payload.challengeId !== 'string' ||
      !isRecord(payload.encryptedOtp)
    ) {
      throw invalidPayload();
    }

    // Reuse the existing encrypted payload validation.
    const parsed = parsePayload({
      verificationTokenId: payload.challengeId,
      encryptedToken: payload.encryptedOtp,
    });

    const challengeId = parsed.verificationTokenId;

    const snapshot = await this.prisma
      .$transaction(async (transaction) => {
        const challenge = await transaction.stepUpChallenge.findUnique({
          where: {
            id: challengeId,
          },
        });

        if (
          !challenge ||
          challenge.actorUserId !== event.aggregateId ||
          challenge.status !== 'PENDING'
        ) {
          return null;
        }

        const user = await transaction.user.findUnique({
          where: {
            id: challenge.actorUserId,
          },

          select: {
            email: true,
            status: true,
            emailVerifiedAt: true,
          },
        });

        const [clock] = await transaction.$queryRaw<{ now: Date }[]>`
          SELECT clock_timestamp() AS now
        `;

        if (
          !clock ||
          !user ||
          user.status !== UserStatus.ACTIVE ||
          !user.emailVerifiedAt ||
          !user.email ||
          challenge.expiresAt <= clock.now
        ) {
          return null;
        }

        return {
          email: user.email,
          actorUserId: challenge.actorUserId,
        };
      })
      .catch(() => {
        throw new OutboxProcessingError(
          OUTBOX_FAILURE_KIND.INFRASTRUCTURE,
          OUTBOX_ERROR_CODE.DATABASE_UNAVAILABLE,
        );
      });

    if (!snapshot) {
      return;
    }

    const context = [
      OUTBOX_EVENT_TYPE.STEP_UP_OTP_REQUESTED,
      snapshot.actorUserId,
      challengeId,
    ].join(':');

    let otp: string;

    try {
      otp = this.encryption.decrypt(parsed.encryptedToken, context);
    } catch {
      throw new OutboxProcessingError(
        OUTBOX_FAILURE_KIND.INFRASTRUCTURE,
        OUTBOX_ERROR_CODE.TOKEN_DECRYPTION_FAILED,
      );
    }

    if (!/^[0-9]{6}$/.test(otp)) {
      throw invalidPayload();
    }

    try {
      await this.email.sendStepUpOtpEmail(snapshot.email, otp);
    } catch (error: unknown) {
      const failure = classifySmtpFailure(error);

      throw new OutboxProcessingError(failure.kind, failure.code);
    }
  }

  private async dispatch(event: OutboxEvent): Promise<void> {
    if (event.eventType === OUTBOX_EVENT_TYPE.STEP_UP_OTP_REQUESTED) {
      await this.deliverStepUpOtp(event);
      return;
    }

    if (event.eventType === OUTBOX_EVENT_TYPE.PASSWORD_RESET_REQUESTED) {
      await this.passwordResetDelivery.deliver(event);

      return;
    }

    if (event.eventType !== OUTBOX_EVENT_TYPE.EMAIL_VERIFICATION_REQUESTED) {
      throw new OutboxProcessingError(
        OUTBOX_FAILURE_KIND.PERMANENT,

        OUTBOX_ERROR_CODE.UNSUPPORTED_EVENT_TYPE,
      );
    }

    const payload = parsePayload(event.payload);

    const verification = await this.prisma.verificationToken
      .findUnique({
        where: {
          id: payload.verificationTokenId,
        },

        include: {
          user: true,
        },
      })
      .catch(() => {
        throw new OutboxProcessingError(
          OUTBOX_FAILURE_KIND.INFRASTRUCTURE,

          OUTBOX_ERROR_CODE.DATABASE_UNAVAILABLE,
        );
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
      // Obsolete events require no delivery.
      return;
    }

    let token: string;

    try {
      token = this.encryption.decrypt(
        payload.encryptedToken,

        payload.verificationTokenId,
      );
    } catch {
      // A wrong encryption key or corrupted
      // ciphertext requires investigation.
      throw new OutboxProcessingError(
        OUTBOX_FAILURE_KIND.INFRASTRUCTURE,

        OUTBOX_ERROR_CODE.TOKEN_DECRYPTION_FAILED,
      );
    }

    try {
      await this.email.sendVerificationEmail(
        verification.user.email,

        token,
      );
    } catch (error: unknown) {
      const failure = classifySmtpFailure(error);

      throw new OutboxProcessingError(
        failure.kind,

        failure.code,
      );
    }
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

  private async recordInfrastructureFailure(
    claimed: ClaimedEvent,

    failure: OutboxFailure,
  ): Promise<void> {
    this.logger.error(
      `Outbox infrastructure failure: event=${claimed.event.id} code=${failure.code}`,
    );

    // Preserve the payload and processing lease.
    // Another worker can recover the event after
    // lease expiration.
    const updated = await this.prisma.$executeRaw`
        UPDATE outbox_events
        SET
          last_error = ${failure.code},
          updated_at = clock_timestamp()
        WHERE id = ${claimed.event.id}::uuid
          AND lock_id = ${claimed.lockId}::uuid
          AND status = 'PROCESSING'
          AND locked_until > clock_timestamp()
      `;

    if (updated !== 1) {
      this.logger.warn(
        `Outbox infrastructure update skipped: ownership lost for event ${claimed.event.id}`,
      );
    }
  }

  private async markFailedOrRetry(
    claimed: ClaimedEvent,

    failure: OutboxFailure = {
      kind: OUTBOX_FAILURE_KIND.TRANSIENT,

      code: OUTBOX_ERROR_CODE.SMTP_UNKNOWN_FAILURE,
    },
  ): Promise<void> {
    const exhausted = claimed.event.attempts >= OUTBOX_POLICY.maximumAttempts;

    const permanent = failure.kind === OUTBOX_FAILURE_KIND.PERMANENT;

    const terminal = exhausted || permanent;

    let updated: number;

    if (terminal) {
      updated = await this.prisma.$executeRaw`
          UPDATE outbox_events
          SET
            status = 'FAILED',
            available_at = clock_timestamp(),
            lock_id = NULL,
            locked_until = NULL,
            last_error = ${failure.code},
            payload = '{}'::jsonb,
            updated_at = clock_timestamp()
          WHERE id = ${claimed.event.id}::uuid
            AND lock_id = ${claimed.lockId}::uuid
            AND status = 'PROCESSING'
            AND locked_until > clock_timestamp()
        `;
    } else {
      const retryDelayMs = calculateRetryDelay(claimed.event.attempts);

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
            last_error = ${failure.code},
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

    const status = terminal ? OutboxStatus.FAILED : OutboxStatus.PENDING;

    this.logger.warn(
      `Outbox event=${claimed.event.id} status=${status} attempt=${claimed.event.attempts} code=${failure.code}`,
    );
  }
}
