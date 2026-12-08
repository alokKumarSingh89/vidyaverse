import { ForbiddenException, Inject, Injectable } from '@nestjs/common';

import { StepUpChallengeStatus } from '../../../generated/prisma/enums.js';

import { PrismaService } from '../../database/prisma.service.js';

import {
  STEP_UP_ERROR,
  STEP_UP_POLICY,
} from '../constants/step-up.constants.js';

import type {
  VerifyStepUpChallengeInput,
  StepUpVerificationResult,
} from '../types/step-up.types.js';

import {
  equalStepUpHashes,
  generateStepUpAuthorization,
  hashStepUpAuthorization,
  hashStepUpOtp,
  isStepUpOtp,
} from '../utils/step-up-crypto.util.js';

import { getStepUpSecret } from '../utils/step-up-secret.util.js';

@Injectable()
export class StepUpVerificationService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async verify(
    input: VerifyStepUpChallengeInput,
  ): Promise<StepUpVerificationResult> {
    if (!isStepUpOtp(input.otp)) {
      throw this.invalidOtp();
    }

    const secret = getStepUpSecret();

    const result = await this.prisma.$transaction(
      async (transaction) => {
        const locked = await transaction.$queryRaw<{ id: string }[]>`
          SELECT id
          FROM step_up_challenges
          WHERE id = ${input.challengeId}::uuid
            AND "actorUserId" = ${input.actor.userId}::uuid
            AND "actorSessionId" = ${input.actor.sessionId}::uuid
          FOR UPDATE
        `;

        if (locked.length !== 1) {
          return null;
        }

        const challenge = await transaction.stepUpChallenge.findUnique({
          where: {
            id: input.challengeId,
          },
        });

        if (!challenge || challenge.status !== StepUpChallengeStatus.PENDING) {
          return null;
        }

        const [clock] = await transaction.$queryRaw<{ now: Date }[]>`
          SELECT clock_timestamp() AS now
        `;

        if (!clock) {
          throw new Error('Database clock unavailable');
        }

        const now = clock.now;

        if (challenge.expiresAt <= now) {
          await transaction.stepUpChallenge.update({
            where: {
              id: challenge.id,
            },

            data: {
              status: StepUpChallengeStatus.EXPIRED,
            },
          });

          return null;
        }

        if (challenge.failedAttempts >= STEP_UP_POLICY.maximumAttempts) {
          await transaction.stepUpChallenge.update({
            where: {
              id: challenge.id,
            },

            data: {
              status: StepUpChallengeStatus.LOCKED,
            },
          });

          return null;
        }

        const submittedHash = hashStepUpOtp(secret, challenge.id, input.otp);

        if (!equalStepUpHashes(challenge.otpHash, submittedHash)) {
          const attempts = challenge.failedAttempts + 1;

          await transaction.stepUpChallenge.update({
            where: {
              id: challenge.id,
            },

            data: {
              failedAttempts: attempts,

              status:
                attempts >= STEP_UP_POLICY.maximumAttempts
                  ? StepUpChallengeStatus.LOCKED
                  : StepUpChallengeStatus.PENDING,
            },
          });

          return null;
        }

        const authorization = generateStepUpAuthorization();

        const expiresAt = new Date(
          now.getTime() + STEP_UP_POLICY.authorizationTtlMs,
        );

        await transaction.stepUpChallenge.update({
          where: {
            id: challenge.id,
          },

          data: {
            status: StepUpChallengeStatus.VERIFIED,

            verifiedAt: now,

            authorizationHash: hashStepUpAuthorization(secret, authorization),

            authorizationExpiresAt: expiresAt,
          },
        });

        return {
          authorization,
          expiresAt: expiresAt.toISOString(),
        };
      },

      {
        maxWait: 5_000,
        timeout: 10_000,
      },
    );

    // Throw outside the transaction so failed attempts
    // and expired challenge updates are committed.
    if (!result) {
      throw this.invalidOtp();
    }

    return result;
  }

  private invalidOtp(): ForbiddenException {
    return new ForbiddenException(STEP_UP_ERROR.INVALID_OTP);
  }
}
