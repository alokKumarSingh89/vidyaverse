import { Inject, Injectable } from '@nestjs/common';

import type { OutboxEvent } from '../../../generated/prisma/client.js';

import { UserStatus } from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import { EmailService } from '../../email/email.service.js';

import {
  hashPasswordResetToken,
  isValidPasswordResetToken,
} from '../../password-management/utils/password-reset-token.util.js';

import { OUTBOX_EVENT_TYPE } from '../constants/outbox.constants.js';

import {
  OUTBOX_ERROR_CODE,
  OUTBOX_FAILURE_KIND,
  OutboxProcessingError,
} from '../errors/outbox-processing.error.js';

import { classifySmtpFailure } from '../utils/failure-classifier.util.js';

import { OutboxEncryptionService } from './outbox-encryption.service.js';

import type { EncryptedValue } from './outbox-encryption.service.js';

interface PasswordResetPayload {
  passwordResetTokenId: string;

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

function parsePayload(value: unknown): PasswordResetPayload {
  if (
    !isRecord(value) ||
    typeof value.passwordResetTokenId !== 'string' ||
    !isRecord(value.encryptedToken)
  ) {
    throw invalidPayload();
  }

  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if (!uuidPattern.test(value.passwordResetTokenId)) {
    throw invalidPayload();
  }

  const encrypted = value.encryptedToken;

  if (
    encrypted.version !== 1 ||
    typeof encrypted.iv !== 'string' ||
    typeof encrypted.ciphertext !== 'string' ||
    typeof encrypted.authTag !== 'string' ||
    encrypted.iv.length !== 16 ||
    encrypted.ciphertext.length !== 60 ||
    encrypted.authTag.length !== 24
  ) {
    throw invalidPayload();
  }

  return {
    passwordResetTokenId: value.passwordResetTokenId,

    encryptedToken: {
      version: 1,

      iv: encrypted.iv,

      ciphertext: encrypted.ciphertext,

      authTag: encrypted.authTag,
    },
  };
}

@Injectable()
export class PasswordResetDeliveryService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,

    @Inject(EmailService)
    private readonly email: EmailService,

    @Inject(OutboxEncryptionService)
    private readonly encryption: OutboxEncryptionService,
  ) {}

  async deliver(event: OutboxEvent): Promise<void> {
    if (event.eventType !== OUTBOX_EVENT_TYPE.PASSWORD_RESET_REQUESTED) {
      throw new OutboxProcessingError(
        OUTBOX_FAILURE_KIND.PERMANENT,

        OUTBOX_ERROR_CODE.UNSUPPORTED_EVENT_TYPE,
      );
    }

    const payload = parsePayload(event.payload);

    const record = await this.prisma.passwordResetToken
      .findUnique({
        where: {
          id: payload.passwordResetTokenId,
        },

        include: {
          user: {
            select: {
              childProfile: {
                select: {
                  userId: true,
                },
              },

              email: true,

              status: true,

              emailVerifiedAt: true,

              credential: {
                select: {
                  passwordChangedAt: true,
                },
              },
            },
          },
        },
      })
      .catch(() => {
        throw new OutboxProcessingError(
          OUTBOX_FAILURE_KIND.INFRASTRUCTURE,

          OUTBOX_ERROR_CODE.DATABASE_UNAVAILABLE,
        );
      });

    if (
      !record ||
      record.userId !== event.aggregateId ||
      record.consumedAt !== null ||
      record.revokedAt !== null ||
      record.expiresAt.getTime() <= Date.now() ||
      record.user.childProfile !== null ||
      record.user.status !== UserStatus.ACTIVE ||
      record.user.emailVerifiedAt === null ||
      !record.user.email ||
      !record.user.credential ||
      record.passwordChangedAt.getTime() !==
        record.user.credential.passwordChangedAt.getTime()
    ) {
      return;
    }

    const context = [
      OUTBOX_EVENT_TYPE.PASSWORD_RESET_REQUESTED,

      event.aggregateId,

      payload.passwordResetTokenId,
    ].join(':');

    let token: string;

    try {
      token = this.encryption.decrypt(
        payload.encryptedToken,

        context,
      );
    } catch {
      throw new OutboxProcessingError(
        OUTBOX_FAILURE_KIND.INFRASTRUCTURE,

        OUTBOX_ERROR_CODE.TOKEN_DECRYPTION_FAILED,
      );
    }

    if (
      !isValidPasswordResetToken(token) ||
      hashPasswordResetToken(token) !== record.tokenHash
    ) {
      throw invalidPayload();
    }

    try {
      await this.email.sendPasswordResetEmail(
        record.user.email,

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
}
