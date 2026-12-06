import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '../../database/prisma.service.js';

import type { SessionRenewalService } from '../../session/services/session-renewal.service.js';

import { InvalidRefreshTokenError } from '../errors/invalid-refresh-token.error.js';

import type { RefreshTokenRepository } from '../repositories/refresh-token.repository.js';

import { generateRefreshToken } from '../utils/refresh-token.util.js';

import { RefreshTokenGeneratorService } from './refresh-token-generator.service.js';

import { RefreshTokenRotationService } from './refresh-token-rotation.service.js';

describe('RefreshTokenRotationService', () => {
  let service: RefreshTokenRotationService;

  const transaction = vi.fn();

  const generator = new RefreshTokenGeneratorService();

  const repository = {
    findTokenLocator: vi.fn(),
  };

  beforeEach(() => {
    vi.resetAllMocks();

    service = new RefreshTokenRotationService(
      {
        $transaction: transaction,
      } as unknown as PrismaService,

      repository as unknown as RefreshTokenRepository,

      generator,

      {} as SessionRenewalService,
    );
  });

  it('rejects malformed tokens without opening a transaction', async () => {
    await expect(
      service.rotate({
        refreshToken: 'invalid',
      }),
    ).rejects.toThrow(InvalidRefreshTokenError);

    expect(transaction).not.toHaveBeenCalled();
  });

  it('rejects empty tokens', async () => {
    await expect(
      service.rotate({
        refreshToken: '',
      }),
    ).rejects.toThrow(InvalidRefreshTokenError);

    expect(transaction).not.toHaveBeenCalled();
  });

  it('rejects unknown tokens', async () => {
    transaction.mockResolvedValue({
      status: 'INVALID',
    });

    await expect(
      service.rotate({
        refreshToken: generateRefreshToken().token,
      }),
    ).rejects.toThrow(InvalidRefreshTokenError);
  });

  it('rejects reused tokens after transaction completion', async () => {
    transaction.mockResolvedValue({
      status: 'REUSE_DETECTED',
    });

    await expect(
      service.rotate({
        refreshToken: generateRefreshToken().token,
      }),
    ).rejects.toThrow(InvalidRefreshTokenError);

    expect(transaction).toHaveBeenCalledTimes(1);
  });

  it('returns the successfully rotated token', async () => {
    const result = {
      refreshToken: generateRefreshToken().token,

      expiresAt: new Date(Date.now() + 60_000),

      userId: 'user-id',

      sessionId: 'session-id',
    };

    transaction.mockResolvedValue({
      status: 'ROTATED',

      value: result,
    });

    await expect(
      service.rotate({
        refreshToken: generateRefreshToken().token,
      }),
    ).resolves.toEqual(result);
  });

  it('propagates infrastructure failures', async () => {
    transaction.mockRejectedValue(new Error('Database unavailable'));

    await expect(
      service.rotate({
        refreshToken: generateRefreshToken().token,
      }),
    ).rejects.toThrow('Database unavailable');
  });

  it('configures bounded transaction timeouts', async () => {
    transaction.mockResolvedValue({
      status: 'INVALID',
    });

    await expect(
      service.rotate({
        refreshToken: generateRefreshToken().token,
      }),
    ).rejects.toThrow();

    expect(transaction).toHaveBeenCalledWith(
      expect.any(Function),

      {
        maxWait: 5_000,

        timeout: 10_000,
      },
    );
  });
});
