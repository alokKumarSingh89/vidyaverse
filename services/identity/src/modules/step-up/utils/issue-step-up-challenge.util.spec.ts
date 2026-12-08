import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../../generated/prisma/client.js';

import { RoleCode, StepUpOperation } from '../../../generated/prisma/enums.js';

import type { OutboxService } from '../../outbox/services/outbox.service.js';

import type { StepUpRepository } from '../repositories/step-up.repository.js';

import type { CreateStepUpChallengeInput } from '../types/step-up.types.js';

import { hashStepUpOtp } from './step-up-crypto.util.js';

import { issueStepUpChallenge } from './issue-step-up-challenge.util.js';

const secret = Buffer.alloc(32, 1);

const now = new Date('2026-01-01T00:00:00.000Z');

const transaction = {} as Prisma.TransactionClient;

const input: CreateStepUpChallengeInput = {
  actor: {
    userId: '11111111-1111-4111-8111-111111111111',
    sessionId: '22222222-2222-4222-8222-222222222222',
  },

  targetUserId: '33333333-3333-4333-8333-333333333333',

  roleCode: RoleCode.ADMIN,

  operation: StepUpOperation.ASSIGN_ROLE,

  password: 'test-only-password',
};

const getDatabaseTime = vi.fn();
const findLatestChallenge = vi.fn();
const cancelOutstandingChallenges = vi.fn();
const createChallenge = vi.fn();
const enqueueStepUpOtp = vi.fn();

const repository = {
  getDatabaseTime,
  findLatestChallenge,
  cancelOutstandingChallenges,
  createChallenge,
} as unknown as StepUpRepository;

const outbox = {
  enqueueStepUpOtp,
} as unknown as OutboxService;

describe('issueStepUpChallenge', () => {
  beforeEach(() => {
    vi.resetAllMocks();

    vi.stubEnv('STEP_UP_HMAC_KEY', secret.toString('hex'));

    getDatabaseTime.mockResolvedValue(now);

    findLatestChallenge.mockResolvedValue(null);

    cancelOutstandingChallenges.mockResolvedValue(0);

    createChallenge.mockResolvedValue(undefined);

    enqueueStepUpOtp.mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  function issue() {
    return issueStepUpChallenge(transaction, repository, outbox, input);
  }

  it('creates a challenge with a five-minute expiration', async () => {
    const result = await issue();

    expect(result.challengeId).toMatch(/^[0-9a-f-]{36}$/);

    expect(result.expiresAt).toBe(
      new Date(now.getTime() + 300_000).toISOString(),
    );
  });

  it('does not expose the OTP in its response', async () => {
    const result = await issue();

    expect(Object.keys(result).sort()).toEqual(['challengeId', 'expiresAt']);
  });

  it('stores a keyed OTP hash', async () => {
    const result = await issue();

    const queued = enqueueStepUpOtp.mock.calls[0]?.[1];

    expect(queued.otp).toMatch(/^[0-9]{6}$/);

    expect(createChallenge).toHaveBeenCalledWith(
      transaction,
      expect.objectContaining({
        id: result.challengeId,

        otpHash: hashStepUpOtp(secret, result.challengeId, queued.otp),
      }),
    );
  });

  it('sends the OTP to the administrator', async () => {
    const result = await issue();

    expect(enqueueStepUpOtp).toHaveBeenCalledWith(transaction, {
      userId: input.actor.userId,

      challengeId: result.challengeId,

      otp: expect.stringMatching(/^[0-9]{6}$/),
    });
  });

  it('cancels outstanding administrator challenges', async () => {
    await issue();

    expect(cancelOutstandingChallenges).toHaveBeenCalledWith(
      transaction,
      input.actor.userId,
    );
  });

  it('enforces the resend cooldown', async () => {
    findLatestChallenge.mockResolvedValue({
      id: 'previous-challenge',

      createdAt: new Date(now.getTime() - 30_000),
    });

    await expect(issue()).rejects.toThrow('Too many verification requests');

    expect(createChallenge).not.toHaveBeenCalled();

    expect(enqueueStepUpOtp).not.toHaveBeenCalled();
  });

  it('allows issuance after the cooldown', async () => {
    findLatestChallenge.mockResolvedValue({
      id: 'previous-challenge',

      createdAt: new Date(now.getTime() - 60_000),
    });

    await expect(issue()).resolves.toBeDefined();
  });

  it('propagates outbox failures to the caller transaction', async () => {
    enqueueStepUpOtp.mockRejectedValue(new Error('Outbox unavailable'));

    await expect(issue()).rejects.toThrow('Outbox unavailable');
  });

  it('fails closed when the HMAC key is unavailable', async () => {
    vi.stubEnv('STEP_UP_HMAC_KEY', '');

    await expect(issue()).rejects.toThrow(
      'Administrator verification is unavailable',
    );

    expect(createChallenge).not.toHaveBeenCalled();
  });
});
