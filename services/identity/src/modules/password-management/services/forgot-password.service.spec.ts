import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '../../database/prisma.service.js';

import type { RateLimitService } from '../../rate-limit/services/rate-limit.service.js';

import type { OutboxService } from '../../outbox/services/outbox.service.js';

import { PasswordResetTokenService } from './password-reset-token.service.js';

import { ForgotPasswordService } from './forgot-password.service.js';

import { PASSWORD_RESET_POLICY } from '../constants/password-reset.constants.js';

import { PASSWORD_RESET_RATE_LIMITS } from '../constants/password-reset-rate-limit.constants.js';

describe('ForgotPasswordService', () => {
  const userId = 'c0a80101-0000-4000-8000-000000000001';

  const credentialId = 'c0a80101-0000-4000-8000-000000000002';

  const tokenId = 'c0a80101-0000-4000-8000-000000000003';

  const now = new Date('2026-12-07T10:00:00.000Z');

  const passwordChangedAt = new Date('2026-12-01T10:00:00.000Z');

  const input = {
    email: 'student@example.test',
  };

  const allowed = {
    allowed: true,

    limit: 3,

    remaining: 2,

    retryAfterSeconds: 0,

    resetAfterSeconds: 60,
  };

  const denied = {
    ...allowed,

    allowed: false,

    remaining: 0,

    retryAfterSeconds: 60,
  };

  const tx = {
    $queryRaw: vi.fn(),

    passwordResetToken: {
      findFirst: vi.fn(),

      count: vi.fn(),

      updateMany: vi.fn(),

      create: vi.fn(),
    },
  };

  const prisma = {
    $transaction: vi.fn(),
  };

  const rateLimiter = {
    consume: vi.fn(),
  };

  const outbox = {
    enqueuePasswordReset: vi.fn(),
  };

  const tokens = new PasswordResetTokenService();

  let service: ForgotPasswordService;

  beforeEach(() => {
    vi.resetAllMocks();

    tx.$queryRaw
      .mockResolvedValueOnce([{ id: userId }])
      .mockResolvedValueOnce([
        {
          id: credentialId,

          passwordChangedAt,
        },
      ])
      .mockResolvedValueOnce([{ now }]);

    tx.passwordResetToken.findFirst.mockResolvedValue(null);

    tx.passwordResetToken.count.mockResolvedValue(0);

    tx.passwordResetToken.updateMany.mockResolvedValue({
      count: 1,
    });

    tx.passwordResetToken.create.mockResolvedValue({
      id: tokenId,
    });

    rateLimiter.consume.mockResolvedValue(allowed);

    outbox.enqueuePasswordReset.mockResolvedValue(undefined);

    prisma.$transaction.mockImplementation(
      async (callback: (transaction: typeof tx) => Promise<unknown>) =>
        callback(tx),
    );

    service = new ForgotPasswordService(
      prisma as unknown as PrismaService,

      rateLimiter as unknown as RateLimitService,

      tokens,

      outbox as unknown as OutboxService,
    );
  });

  it('returns the generic response', async () => {
    await expect(service.forgotPassword(input)).resolves.toEqual({
      message: PASSWORD_RESET_POLICY.genericResponseMessage,
    });
  });

  it('normalizes email addresses', async () => {
    await service.forgotPassword({
      email: ' STUDENT@EXAMPLE.TEST ',
    });

    expect(rateLimiter.consume).toHaveBeenCalledWith(
      PASSWORD_RESET_RATE_LIMITS.COOLDOWN,

      input.email,
    );
  });

  it('checks both account rate limits', async () => {
    await service.forgotPassword(input);

    expect(rateLimiter.consume).toHaveBeenNthCalledWith(
      1,

      PASSWORD_RESET_RATE_LIMITS.COOLDOWN,

      input.email,
    );

    expect(rateLimiter.consume).toHaveBeenNthCalledWith(
      2,

      PASSWORD_RESET_RATE_LIMITS.HOURLY,

      input.email,
    );
  });

  it('does not query the database during cooldown', async () => {
    rateLimiter.consume.mockResolvedValueOnce(denied);

    await service.forgotPassword(input);

    expect(prisma.$transaction).not.toHaveBeenCalled();

    expect(rateLimiter.consume).toHaveBeenCalledTimes(1);
  });

  it('does not issue tokens when hourly limit is exceeded', async () => {
    rateLimiter.consume
      .mockResolvedValueOnce(allowed)
      .mockResolvedValueOnce(denied);

    await service.forgotPassword(input);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('returns a generic response for unknown users', async () => {
    tx.$queryRaw.mockReset();

    tx.$queryRaw.mockResolvedValueOnce([]);

    await expect(service.forgotPassword(input)).resolves.toEqual({
      message: PASSWORD_RESET_POLICY.genericResponseMessage,
    });

    expect(tx.passwordResetToken.create).not.toHaveBeenCalled();
  });

  it('does not issue tokens without credentials', async () => {
    tx.$queryRaw.mockReset();

    tx.$queryRaw
      .mockResolvedValueOnce([{ id: userId }])
      .mockResolvedValueOnce([]);

    await service.forgotPassword(input);

    expect(tx.passwordResetToken.create).not.toHaveBeenCalled();
  });

  it('enforces the database cooldown', async () => {
    tx.passwordResetToken.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: tokenId,
      });

    await service.forgotPassword(input);

    expect(tx.passwordResetToken.create).not.toHaveBeenCalled();
  });

  it('enforces the database hourly limit', async () => {
    tx.passwordResetToken.count.mockResolvedValueOnce(3);

    await service.forgotPassword(input);

    expect(tx.passwordResetToken.create).not.toHaveBeenCalled();
  });

  it('revokes only expired or credential-stale reset tokens', async () => {
    await service.forgotPassword(input);

    expect(tx.passwordResetToken.updateMany).toHaveBeenCalledWith({
      where: {
        userId,

        consumedAt: null,

        revokedAt: null,

        OR: [
          {
            expiresAt: {
              lte: now,
            },
          },

          {
            passwordChangedAt: {
              not: passwordChangedAt,
            },
          },
        ],
      },

      data: {
        revokedAt: now,
      },
    });
  });
  it('preserves an existing valid reset token', async () => {
    tx.passwordResetToken.findFirst.mockResolvedValueOnce({
      id: tokenId,
    });

    await service.forgotPassword(input);

    expect(tx.passwordResetToken.updateMany).not.toHaveBeenCalled();

    expect(tx.passwordResetToken.create).not.toHaveBeenCalled();

    expect(outbox.enqueuePasswordReset).not.toHaveBeenCalled();
  });
  it('creates a credential-bound reset token', async () => {
    await service.forgotPassword(input);

    expect(tx.passwordResetToken.create).toHaveBeenCalledWith({
      data: {
        userId,

        tokenHash: expect.stringMatching(/^[a-f0-9]{64}$/),

        passwordChangedAt,

        createdAt: now,

        expiresAt: new Date(now.getTime() + 900_000),
      },

      select: {
        id: true,
      },
    });
  });

  it('enqueues the corresponding raw token in the same transaction', async () => {
    await service.forgotPassword(input);

    const [, event] = outbox.enqueuePasswordReset.mock.calls[0]!;

    const [creation] = tx.passwordResetToken.create.mock.calls[0]!;

    expect(event.userId).toBe(userId);

    expect(event.passwordResetTokenId).toBe(tokenId);

    expect(tokens.hash(event.rawToken)).toBe(creation.data.tokenHash);

    expect(outbox.enqueuePasswordReset.mock.calls[0]![0]).toBe(tx);
  });

  it('propagates Redis failures', async () => {
    rateLimiter.consume.mockRejectedValueOnce(new Error('Redis unavailable'));

    await expect(service.forgotPassword(input)).rejects.toThrow(
      'Redis unavailable',
    );

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('propagates outbox failures', async () => {
    outbox.enqueuePasswordReset.mockRejectedValueOnce(
      new Error('Outbox unavailable'),
    );

    await expect(service.forgotPassword(input)).rejects.toThrow(
      'Outbox unavailable',
    );
  });

  it('uses bounded transaction timeouts', async () => {
    await service.forgotPassword(input);

    expect(prisma.$transaction).toHaveBeenCalledWith(
      expect.any(Function),

      {
        maxWait: 5_000,

        timeout: 10_000,
      },
    );
  });
});
