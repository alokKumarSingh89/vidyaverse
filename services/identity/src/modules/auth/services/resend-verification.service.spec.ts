import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ServiceUnavailableException } from '@nestjs/common';

import type { PrismaService } from '../../database/prisma.service.js';

import type { RateLimitService } from '../../rate-limit/services/rate-limit.service.js';

import type { OutboxService } from '../../outbox/services/outbox.service.js';

import type { VerificationTokenService } from './verification-token.service.js';

import { ResendVerificationService } from './resend-verification.service.js';

import { RESEND_VERIFICATION_RESPONSE } from '../constants/email-verification.constants.js';

describe('ResendVerificationService', () => {
  const transaction = {
    $queryRaw: vi.fn(),

    verificationToken: {
      findFirst: vi.fn(),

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

  const verificationTokens = {
    generate: vi.fn(),
  };

  const outbox = {
    enqueueEmailVerification: vi.fn(),
  };

  const dto = {
    email: 'learner@example.com',
  };

  let service: ResendVerificationService;

  beforeEach(() => {
    vi.resetAllMocks();

    prisma.$transaction.mockImplementation(
      async (callback: (tx: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    );

    rateLimiter.consume.mockResolvedValue({
      allowed: true,
    });

    transaction.$queryRaw.mockResolvedValue([{ id: 'user-1' }]);

    transaction.verificationToken.findFirst.mockResolvedValue(null);

    transaction.verificationToken.updateMany.mockResolvedValue({ count: 1 });

    transaction.verificationToken.create.mockResolvedValue({ id: 'token-1' });

    verificationTokens.generate.mockReturnValue({
      rawToken: 'raw-token',

      tokenHash: 'hashed-token',

      expiresAt: new Date(Date.now() + 30 * 60_000),
    });

    outbox.enqueueEmailVerification.mockResolvedValue(undefined);

    service = new ResendVerificationService(
      prisma as unknown as PrismaService,

      rateLimiter as unknown as RateLimitService,

      verificationTokens as unknown as VerificationTokenService,

      outbox as unknown as OutboxService,
    );
  });

  it('returns a generic accepted response', async () => {
    await expect(service.resend(dto)).resolves.toEqual(
      RESEND_VERIFICATION_RESPONSE,
    );
  });

  it('normalizes email before rate limiting', async () => {
    await service.resend({
      email: ' LEARNER@EXAMPLE.COM ',
    });

    expect(rateLimiter.consume).toHaveBeenNthCalledWith(
      1,

      expect.objectContaining({
        name: 'verification-email-cooldown',
      }),

      'learner@example.com',
    );
  });

  it('does not access the database during cooldown', async () => {
    rateLimiter.consume.mockResolvedValueOnce({
      allowed: false,
    });

    await expect(service.resend(dto)).resolves.toEqual(
      RESEND_VERIFICATION_RESPONSE,
    );

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('does not access the database when hourly limit is exceeded', async () => {
    rateLimiter.consume
      .mockResolvedValueOnce({
        allowed: true,
      })
      .mockResolvedValueOnce({
        allowed: false,
      });

    await service.resend(dto);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('returns the same response for an unknown or ineligible user', async () => {
    transaction.$queryRaw.mockResolvedValue([]);

    await expect(service.resend(dto)).resolves.toEqual(
      RESEND_VERIFICATION_RESPONSE,
    );

    expect(verificationTokens.generate).not.toHaveBeenCalled();
  });

  it('does not create a token when a recent token exists', async () => {
    transaction.verificationToken.findFirst.mockResolvedValue({
      id: 'recent-token',
    });

    await service.resend(dto);

    expect(transaction.verificationToken.create).not.toHaveBeenCalled();

    expect(outbox.enqueueEmailVerification).not.toHaveBeenCalled();
  });

  it('revokes previous unused tokens', async () => {
    await service.resend(dto);

    expect(transaction.verificationToken.updateMany).toHaveBeenCalledWith({
      where: {
        userId: 'user-1',

        consumedAt: null,

        revokedAt: null,
      },

      data: {
        revokedAt: expect.any(Date),
      },
    });
  });

  it('stores the token hash rather than the raw token', async () => {
    await service.resend(dto);

    expect(transaction.verificationToken.create).toHaveBeenCalledWith({
      data: {
        userId: 'user-1',

        tokenHash: 'hashed-token',

        expiresAt: expect.any(Date),
      },

      select: {
        id: true,
      },
    });
  });

  it('creates the outbox event inside the transaction', async () => {
    await service.resend(dto);

    expect(outbox.enqueueEmailVerification).toHaveBeenCalledWith(
      transaction,

      {
        userId: 'user-1',

        verificationTokenId: 'token-1',

        rawToken: 'raw-token',
      },
    );
  });

  it('propagates outbox failures to the transaction', async () => {
    outbox.enqueueEmailVerification.mockRejectedValue(
      new Error('Outbox failure'),
    );

    await expect(service.resend(dto)).rejects.toThrow('Outbox failure');
  });

  it('fails closed when Redis is unavailable', async () => {
    rateLimiter.consume.mockRejectedValue(new ServiceUnavailableException());

    await expect(service.resend(dto)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
