import { ForbiddenException } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import {
  StepUpChallengeStatus,
  type RoleCode,
  StepUpOperation,
} from '../../../generated/prisma/enums.js';

import { STEP_UP_ERROR } from '../constants/step-up.constants.js';

import {
  hashStepUpAuthorization,
  isStepUpAuthorization,
} from './step-up-crypto.util.js';

export interface ConsumeStepUpAuthorizationInput {
  readonly actorUserId: string;
  readonly actorSessionId: string;
  readonly targetUserId: string;
  readonly roleCode: RoleCode;
  readonly operation: StepUpOperation;
  readonly authorization: string;
  readonly requestDigest?: string;
}

function invalidAuthorization(): ForbiddenException {
  return new ForbiddenException(STEP_UP_ERROR.INVALID_AUTHORIZATION);
}

export async function consumeStepUpAuthorization(
  transaction: Prisma.TransactionClient,
  secret: Buffer,
  input: ConsumeStepUpAuthorizationInput,
): Promise<void> {
  if (
    input.operation === StepUpOperation.UPDATE_ROLE_PERMISSIONS &&
    (
      !input.requestDigest ||
      !/^[a-f0-9]{64}$/.test(input.requestDigest)
    )
  ) {
    throw invalidAuthorization();
  }

  if (!isStepUpAuthorization(input.authorization)) {
    throw invalidAuthorization();
  }

  const authorizationHash = hashStepUpAuthorization(
    secret,
    input.authorization,
  );

  const locked = await transaction.$queryRaw<{ id: string }[]>`
    SELECT id
    FROM step_up_challenges
    WHERE "authorizationHash" = ${authorizationHash}
    FOR UPDATE
  `;

  const challenge = locked[0];

  if (!challenge || locked.length !== 1) {
    throw invalidAuthorization();
  }

  const [clock] = await transaction.$queryRaw<{ now: Date }[]>`
    SELECT clock_timestamp() AS now
  `;

  if (!clock) {
    throw new Error('Database clock unavailable');
  }

  const result = await transaction.stepUpChallenge.updateMany({
    where: {
      id: challenge.id,

      authorizationHash,

      actorUserId: input.actorUserId,

      actorSessionId: input.actorSessionId,

      targetUserId: input.targetUserId,

      roleCode: input.roleCode,

      operation: input.operation,
      ...(input.requestDigest !== undefined
        ? { requestDigest: input.requestDigest }
        : {}),


      status: StepUpChallengeStatus.VERIFIED,

      verifiedAt: {
        not: null,
      },

      consumedAt: null,

      authorizationExpiresAt: {
        gt: clock.now,
      },
    },

    data: {
      status: StepUpChallengeStatus.CONSUMED,

      consumedAt: clock.now,

      authorizationHash: null,
    },
  });

  if (result.count !== 1) {
    throw invalidAuthorization();
  }
}
