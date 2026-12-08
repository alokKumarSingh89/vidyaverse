import { randomUUID } from 'node:crypto';

import type { PrismaClient } from '../../src/generated/prisma/client.js';

import {
  StepUpChallengeStatus,
  type RoleCode,
  type StepUpOperation,
} from '../../src/generated/prisma/enums.js';

import {
  generateStepUpAuthorization,
  hashStepUpAuthorization,
  hashStepUpOtp,
} from '../../src/modules/step-up/utils/step-up-crypto.util.js';

import { getStepUpSecret } from '../../src/modules/step-up/utils/step-up-secret.util.js';

export interface StepUpTestInput {
  readonly actor: {
    readonly userId: string;
    readonly sessionId: string;
  };

  readonly targetUserId: string;

  readonly roleCode: RoleCode;
}

export async function createTestStepUpAuthorization<T extends StepUpTestInput>(
  prisma: PrismaClient,
  input: T,
  operation: StepUpOperation,
  options: {
    readonly expired?: boolean;
  } = {},
): Promise<T & { authorization: string }> {
  const databaseUrl = process.env.DATABASE_URL;

  if (process.env.NODE_ENV !== 'test' || !databaseUrl) {
    throw new Error('Step-up fixture requires test environment');
  }

  const url = new URL(databaseUrl);

  if (
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.pathname !== '/identity_test_db'
  ) {
    throw new Error('Unsafe step-up fixture database');
  }

  const secret = getStepUpSecret();

  const authorization = generateStepUpAuthorization();

  const challengeId = randomUUID();

  const [clock] = await prisma.$queryRaw<
    Array<{ now: Date }>
  >`SELECT clock_timestamp() AS now`;

  if (!clock) {
    throw new Error('Database clock unavailable');
  }

  const now = clock.now;

  await prisma.stepUpChallenge.create({
    data: {
      id: challengeId,

      actorUserId: input.actor.userId,

      actorSessionId: input.actor.sessionId,

      targetUserId: input.targetUserId,

      roleCode: input.roleCode,

      operation,

      status: StepUpChallengeStatus.VERIFIED,

      otpHash: hashStepUpOtp(secret, challengeId, '123456'),

      authorizationHash: hashStepUpAuthorization(secret, authorization),

      verifiedAt: now,

      expiresAt: new Date(now.getTime() + 300_000),

      authorizationExpiresAt: new Date(
        now.getTime() + (options.expired ? -1000 : 120_000),
      ),
    },
  });

  return {
    ...input,
    authorization,
  };
}
