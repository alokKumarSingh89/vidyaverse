import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../../generated/prisma/client.js';

import {
  RoleCode,
  StepUpOperation,
  StepUpChallengeStatus,
} from '../../../generated/prisma/enums.js';

import {
  consumeStepUpAuthorization,
  type ConsumeStepUpAuthorizationInput,
} from './consume-step-up-authorization.util.js';

import {
  generateStepUpAuthorization,
  hashStepUpAuthorization,
} from './step-up-crypto.util.js';

const secret = Buffer.alloc(32, 1);

const now = new Date('2026-01-01T00:00:00.000Z');

const challengeId = '123e4567-e89b-42d3-a456-426614174004';

const input: ConsumeStepUpAuthorizationInput = {
  actorUserId: '123e4567-e89b-42d3-a456-426614174001',
  actorSessionId: '123e4567-e89b-42d3-a456-426614174002',
  targetUserId: '123e4567-e89b-42d3-a456-426614174003',
  roleCode: RoleCode.ADMIN,
  operation: StepUpOperation.ASSIGN_ROLE,
  authorization: generateStepUpAuthorization(),
};

const queryRaw = vi.fn();
const updateMany = vi.fn();

const transaction = {
  $queryRaw: queryRaw,

  stepUpChallenge: {
    updateMany,
  },
} as unknown as Prisma.TransactionClient;

describe('consumeStepUpAuthorization', () => {
  beforeEach(() => {
    vi.resetAllMocks();

    queryRaw
      .mockResolvedValueOnce([{ id: challengeId }])
      .mockResolvedValueOnce([{ now }]);

    updateMany.mockResolvedValue({ count: 1 });
  });

  it('consumes an operation-bound authorization', async () => {
    await consumeStepUpAuthorization(transaction, secret, input);

    expect(updateMany).toHaveBeenCalledExactlyOnceWith({
      where: {
        id: challengeId,

        authorizationHash: hashStepUpAuthorization(secret, input.authorization),

        actorUserId: input.actorUserId,

        actorSessionId: input.actorSessionId,

        targetUserId: input.targetUserId,

        roleCode: input.roleCode,

        operation: input.operation,

        status: StepUpChallengeStatus.VERIFIED,

        verifiedAt: {
          not: null,
        },

        consumedAt: null,

        authorizationExpiresAt: {
          gt: now,
        },
      },

      data: {
        status: StepUpChallengeStatus.CONSUMED,

        consumedAt: now,

        authorizationHash: null,
      },
    });
  });

  it('locks the challenge before reading database time', async () => {
    await consumeStepUpAuthorization(transaction, secret, input);

    expect(String(queryRaw.mock.calls[0]?.[0])).toContain('FOR UPDATE');

    expect(String(queryRaw.mock.calls[1]?.[0])).toContain('clock_timestamp()');
  });

  it('rejects malformed authorization tokens', async () => {
    await expect(
      consumeStepUpAuthorization(transaction, secret, {
        ...input,
        authorization: 'invalid',
      }),
    ).rejects.toThrow('Additional administrator verification is required');

    expect(queryRaw).not.toHaveBeenCalled();
  });

  it('rejects missing or consumed challenges', async () => {
    queryRaw.mockReset();
    queryRaw.mockResolvedValueOnce([]);

    await expect(
      consumeStepUpAuthorization(transaction, secret, input),
    ).rejects.toThrow('Additional administrator verification is required');

    expect(updateMany).not.toHaveBeenCalled();
  });

  it('rejects expired or mismatched authorizations', async () => {
    updateMany.mockResolvedValue({ count: 0 });

    await expect(
      consumeStepUpAuthorization(transaction, secret, input),
    ).rejects.toThrow('Additional administrator verification is required');
  });

  it('fails closed without a database clock', async () => {
    queryRaw.mockReset();

    queryRaw
      .mockResolvedValueOnce([{ id: challengeId }])
      .mockResolvedValueOnce([]);

    await expect(
      consumeStepUpAuthorization(transaction, secret, input),
    ).rejects.toThrow('Database clock unavailable');

    expect(updateMany).not.toHaveBeenCalled();
  });

  it('propagates transaction failures', async () => {
    updateMany.mockRejectedValue(new Error('Transaction failed'));

    await expect(
      consumeStepUpAuthorization(transaction, secret, input),
    ).rejects.toThrow('Transaction failed');
  });
});
