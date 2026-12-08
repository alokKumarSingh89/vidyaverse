import { randomUUID } from 'node:crypto';

import { HttpException, HttpStatus } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import type { OutboxService } from '../../outbox/services/outbox.service.js';

import {
  STEP_UP_ERROR,
  STEP_UP_POLICY,
} from '../constants/step-up.constants.js';

import type { StepUpRepository } from '../repositories/step-up.repository.js';

import type {
  CreateStepUpChallengeInput,
  StepUpChallengeResult,
} from '../types/step-up.types.js';

import { generateStepUpOtp, hashStepUpOtp } from './step-up-crypto.util.js';

import { getStepUpSecret } from './step-up-secret.util.js';

export async function issueStepUpChallenge(
  transaction: Prisma.TransactionClient,
  repository: StepUpRepository,
  outbox: OutboxService,
  input: CreateStepUpChallengeInput,
): Promise<StepUpChallengeResult> {
  const secret = getStepUpSecret();

  const now = await repository.getDatabaseTime(transaction);

  const latest = await repository.findLatestChallenge(
    transaction,
    input.actor.userId,
  );

  if (
    latest &&
    now.getTime() - latest.createdAt.getTime() < STEP_UP_POLICY.resendCooldownMs
  ) {
    throw new HttpException(
      STEP_UP_ERROR.RATE_LIMITED,
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  const challengeId = randomUUID();

  const otp = generateStepUpOtp();

  const expiresAt = new Date(now.getTime() + STEP_UP_POLICY.otpTtlMs);

  await repository.cancelOutstandingChallenges(transaction, input.actor.userId);

  await repository.createChallenge(transaction, {
    id: challengeId,

    request: input,

    otpHash: hashStepUpOtp(secret, challengeId, otp),

    expiresAt,

    createdAt: now,
  });

  await outbox.enqueueStepUpOtp(transaction, {
    userId: input.actor.userId,
    challengeId,
    otp,
  });

  return {
    challengeId,
    expiresAt: expiresAt.toISOString(),
  };
}
