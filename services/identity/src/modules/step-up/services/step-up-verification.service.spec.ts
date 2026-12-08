import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { StepUpChallengeStatus } from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import { hashStepUpOtp } from '../utils/step-up-crypto.util.js';

import { StepUpVerificationService } from './step-up-verification.service.js';

const secret = Buffer.alloc(32, 1);

const now = new Date('2026-01-01T00:00:00.000Z');

const challengeId = '11111111-1111-4111-8111-111111111111';

const input = {
  actor: {
    userId: '22222222-2222-4222-8222-222222222222',

    sessionId: '33333333-3333-4333-8333-333333333333',
  },

  challengeId,

  otp: '123456',
};

const challenge = {
  id: challengeId,

  status: StepUpChallengeStatus.PENDING,

  failedAttempts: 0,

  otpHash: hashStepUpOtp(secret, challengeId, input.otp),

  expiresAt: new Date(now.getTime() + 300_000),
};

const queryRaw = vi.fn();
const findUnique = vi.fn();
const update = vi.fn();

const transaction = {
  $queryRaw: queryRaw,

  stepUpChallenge: {
    findUnique,
    update,
  },
};

const prisma = {
  $transaction: vi.fn(
    async (operation: (client: typeof transaction) => Promise<unknown>) =>
      operation(transaction),
  ),
} as unknown as PrismaService;

describe('StepUpVerificationService', () => {
  let service: StepUpVerificationService;

  beforeEach(() => {
    vi.clearAllMocks();

    vi.stubEnv('STEP_UP_HMAC_KEY', secret.toString('hex'));

    queryRaw.mockReset();

    queryRaw
      .mockResolvedValueOnce([{ id: challengeId }])
      .mockResolvedValueOnce([{ now }]);

    findUnique.mockResolvedValue(challenge);

    update.mockResolvedValue({});

    service = new StepUpVerificationService(prisma);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('verifies a valid OTP', async () => {
    const result = await service.verify(input);

    expect(result.authorization).toMatch(/^[A-Za-z0-9_-]{43}$/);

    expect(result.expiresAt).toBe(
      new Date(now.getTime() + 120_000).toISOString(),
    );

    expect(update).toHaveBeenCalledWith({
      where: {
        id: challengeId,
      },

      data: expect.objectContaining({
        status: StepUpChallengeStatus.VERIFIED,
        verifiedAt: now,
      }),
    });
  });

  it('increments failed attempts for incorrect OTPs', async () => {
    await expect(
      service.verify({
        ...input,
        otp: '654321',
      }),
    ).rejects.toThrow('Invalid or expired verification code');

    expect(update).toHaveBeenCalledWith({
      where: {
        id: challengeId,
      },

      data: {
        failedAttempts: 1,
        status: StepUpChallengeStatus.PENDING,
      },
    });
  });

  it('locks a challenge after five failures', async () => {
    findUnique.mockResolvedValue({
      ...challenge,
      failedAttempts: 4,
    });

    await expect(
      service.verify({
        ...input,
        otp: '654321',
      }),
    ).rejects.toThrow();

    expect(update).toHaveBeenCalledWith({
      where: {
        id: challengeId,
      },

      data: {
        failedAttempts: 5,
        status: StepUpChallengeStatus.LOCKED,
      },
    });
  });

  it('expires outdated challenges', async () => {
    findUnique.mockResolvedValue({
      ...challenge,
      expiresAt: now,
    });

    await expect(service.verify(input)).rejects.toThrow();

    expect(update).toHaveBeenCalledWith({
      where: {
        id: challengeId,
      },

      data: {
        status: StepUpChallengeStatus.EXPIRED,
      },
    });
  });

  it.each([
    StepUpChallengeStatus.VERIFIED,
    StepUpChallengeStatus.CONSUMED,
    StepUpChallengeStatus.LOCKED,
    StepUpChallengeStatus.EXPIRED,
    StepUpChallengeStatus.CANCELLED,
  ])('rejects challenges in status %s', async (status) => {
    findUnique.mockResolvedValue({
      ...challenge,
      status,
    });

    await expect(service.verify(input)).rejects.toThrow();

    expect(update).not.toHaveBeenCalled();
  });

  it('rejects challenges belonging to another actor or session', async () => {
    queryRaw.mockReset();
    queryRaw.mockResolvedValueOnce([]);

    await expect(service.verify(input)).rejects.toThrow();

    expect(findUnique).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it('rejects malformed OTPs', async () => {
    await expect(
      service.verify({
        ...input,
        otp: 'invalid',
      }),
    ).rejects.toThrow();

    expect(queryRaw).not.toHaveBeenCalled();
  });

  it('fails closed without a cryptographic key', async () => {
    vi.stubEnv('STEP_UP_HMAC_KEY', '');

    await expect(service.verify(input)).rejects.toThrow(
      'Administrator verification is unavailable',
    );

    expect(queryRaw).not.toHaveBeenCalled();
  });
});
