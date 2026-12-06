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
    }

    await this.activeRun;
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
    await this.failExhaustedEvents();

    const claimed = await this.claimNext();

    if (!claimed) {
      return false;
    }

    try {
      await this.dispatch(claimed.event);

      await this.markPublished(claimed);
    } catch {
      await this.markFailedOrRetry(claimed);
    }

    return true;
  }

  private async failExhaustedEvents(): Promise<void> {
    await this.prisma.outboxEvent.updateMany({
      where: {
        status: OutboxStatus.PROCESSING,

        lockedUntil: {
          lte: new Date(),
        },

        attempts: {
          gte: OUTBOX_POLICY.maximumAttempts,
        },
      },

      data: {
        status: OutboxStatus.FAILED,
        lockId: null,
        lockedUntil: null,
        payload: {},
        lastError: 'Processing attempts exhausted',
      },
    });
  }

  private async claimNext(): Promise<ClaimedEvent | null> {
    const now = new Date();

    const eligible = {
      attempts: {
        lt: OUTBOX_POLICY.maximumAttempts,
      },

      OR: [
        {
          status: OutboxStatus.PENDING,
          availableAt: {
            lte: now,
          },
        },

        {
          status: OutboxStatus.PROCESSING,
          lockedUntil: {
            lte: now,
          },
        },
      ],
    };

    const candidate = await this.prisma.outboxEvent.findFirst({
      where: eligible,

      orderBy: [
        {
          availableAt: 'asc',
        },

        {
          createdAt: 'asc',
        },
      ],
    });

    if (!candidate) {
      return null;
    }

    const lockId = randomUUID();

    const lockedUntil = new Date(now.getTime() + OUTBOX_POLICY.leaseDurationMs);

    const result = await this.prisma.outboxEvent.updateMany({
      where: {
        id: candidate.id,

        ...eligible,
      },

      data: {
        status: OutboxStatus.PROCESSING,

        lockId,

        lockedUntil,

        attempts: {
          increment: 1,
        },
      },
    });

    if (result.count !== 1) {
      return null;
    }

    const event = await this.prisma.outboxEvent.findFirst({
      where: {
        id: candidate.id,

        lockId,
      },
    });

    if (!event) {
      return null;
    }

    return {
      event,

      lockId,
    };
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
    await this.prisma.outboxEvent.updateMany({
      where: {
        id: claimed.event.id,

        lockId: claimed.lockId,

        status: OutboxStatus.PROCESSING,
      },

      data: {
        status: OutboxStatus.PUBLISHED,

        publishedAt: new Date(),

        lockId: null,

        lockedUntil: null,

        lastError: null,

        // Remove encrypted verification secrets
        // after successful processing.
        payload: {},
      },
    });
  }

  private async markFailedOrRetry(claimed: ClaimedEvent): Promise<void> {
    const exhausted = claimed.event.attempts >= OUTBOX_POLICY.maximumAttempts;

    // Calculate exponential backoff with equal jitter.
    // Terminal failures do not require another retry delay.
    const retryDelayMs = exhausted
      ? 0
      : calculateRetryDelay(claimed.event.attempts);

    const availableAt = new Date(Date.now() + retryDelayMs);

    await this.prisma.outboxEvent.updateMany({
      where: {
        id: claimed.event.id,

        lockId: claimed.lockId,

        status: OutboxStatus.PROCESSING,
      },

      data: {
        status: exhausted ? OutboxStatus.FAILED : OutboxStatus.PENDING,

        availableAt,

        lockId: null,

        lockedUntil: null,

        lastError: 'Email event processing failed',

        ...(exhausted
          ? {
              payload: {},
            }
          : {}),
      },
    });

    this.logger.warn(
      `Outbox event ${claimed.event.id} failed; attempt ${claimed.event.attempts}`,
    );
  }
}
