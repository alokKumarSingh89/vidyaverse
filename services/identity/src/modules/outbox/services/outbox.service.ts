import { Inject, Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { OUTBOX_EVENT_TYPE } from '../constants/outbox.constants.js';

import { OutboxEncryptionService } from './outbox-encryption.service.js';

interface EmailVerificationEventInput {
  userId: string;

  verificationTokenId: string;

  rawToken: string;
}

interface PasswordResetEventInput {
  userId: string;

  passwordResetTokenId: string;

  rawToken: string;
}

@Injectable()
export class OutboxService {
  constructor(
    @Inject(OutboxEncryptionService)
    private readonly encryption: OutboxEncryptionService,
  ) {}

  async enqueueEmailVerification(
    transaction: Prisma.TransactionClient,

    input: EmailVerificationEventInput,
  ): Promise<void> {
    const encryptedToken = this.encryption.encrypt(
      input.rawToken,

      input.verificationTokenId,
    );

    await transaction.outboxEvent.create({
      data: {
        eventType: OUTBOX_EVENT_TYPE.EMAIL_VERIFICATION_REQUESTED,

        aggregateId: input.userId,

        payload: {
          verificationTokenId: input.verificationTokenId,

          encryptedToken: {
            version: encryptedToken.version,

            iv: encryptedToken.iv,

            ciphertext: encryptedToken.ciphertext,

            authTag: encryptedToken.authTag,
          },
        },
      },
    });
  }

  async enqueuePasswordReset(
    transaction: Prisma.TransactionClient,

    input: PasswordResetEventInput,
  ): Promise<void> {
    const context = [
      OUTBOX_EVENT_TYPE.PASSWORD_RESET_REQUESTED,

      input.userId,

      input.passwordResetTokenId,
    ].join(':');

    const encryptedToken = this.encryption.encrypt(
      input.rawToken,

      context,
    );

    await transaction.outboxEvent.create({
      data: {
        eventType: OUTBOX_EVENT_TYPE.PASSWORD_RESET_REQUESTED,

        aggregateId: input.userId,

        payload: {
          passwordResetTokenId: input.passwordResetTokenId,

          encryptedToken: {
            version: encryptedToken.version,

            iv: encryptedToken.iv,

            ciphertext: encryptedToken.ciphertext,

            authTag: encryptedToken.authTag,
          },
        },
      },
    });
  }

  async enqueueStepUpOtp(
    transaction: Prisma.TransactionClient,
    input: {
      userId: string;
      challengeId: string;
      otp: string;
    },
  ): Promise<void> {
    const context = [
      OUTBOX_EVENT_TYPE.STEP_UP_OTP_REQUESTED,
      input.userId,
      input.challengeId,
    ].join(':');

    const encryptedOtp = this.encryption.encrypt(input.otp, context);

    await transaction.outboxEvent.create({
      data: {
        eventType: OUTBOX_EVENT_TYPE.STEP_UP_OTP_REQUESTED,
        aggregateId: input.userId,
        payload: {
          challengeId: input.challengeId,
          encryptedOtp: {
            version: encryptedOtp.version,
            iv: encryptedOtp.iv,
            ciphertext: encryptedOtp.ciphertext,
            authTag: encryptedOtp.authTag,
          },
        },
      },
    });
  }
}
