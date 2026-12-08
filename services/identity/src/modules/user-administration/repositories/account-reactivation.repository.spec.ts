import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../../generated/prisma/client.js';

import { UserStatus } from '../../../generated/prisma/enums.js';

import { AccountReactivationRepository } from './account-reactivation.repository.js';

describe('AccountReactivationRepository', () => {
  const userId = '11111111-1111-4111-8111-111111111111';

  const now = new Date();

  const transaction = {
    user: {
      findUnique: vi.fn(),
      updateMany: vi.fn(),
    },
  };

  const tx = transaction as unknown as Prisma.TransactionClient;

  const repository = new AccountReactivationRepository();

  beforeEach(() => {
    vi.resetAllMocks();

    transaction.user.findUnique.mockResolvedValue({
      emailVerifiedAt: now,
      credential: {
        userId,
      },
    });

    transaction.user.updateMany.mockResolvedValue({
      count: 1,
    });
  });

  it('returns account eligibility', async () => {
    await expect(repository.getEligibility(tx, userId)).resolves.toEqual({
      emailVerifiedAt: now,
      hasCredential: true,
    });
  });

  it('does not select password hashes', async () => {
    await repository.getEligibility(tx, userId);

    expect(transaction.user.findUnique).toHaveBeenCalledWith({
      where: {
        id: userId,
      },
      select: {
        emailVerifiedAt: true,
        credential: {
          select: {
            userId: true,
          },
        },
      },
    });
  });

  it('returns null for missing accounts', async () => {
    transaction.user.findUnique.mockResolvedValue(null);

    await expect(repository.getEligibility(tx, userId)).resolves.toBeNull();
  });

  it('detects missing credentials', async () => {
    transaction.user.findUnique.mockResolvedValue({
      emailVerifiedAt: now,
      credential: null,
    });

    await expect(repository.getEligibility(tx, userId)).resolves.toEqual({
      emailVerifiedAt: now,
      hasCredential: false,
    });
  });

  it('conditionally reactivates eligible suspended accounts', async () => {
    await expect(repository.reactivateAccount(tx, userId)).resolves.toBe(true);

    expect(transaction.user.updateMany).toHaveBeenCalledWith({
      where: {
        id: userId,
        status: UserStatus.SUSPENDED,
        emailVerifiedAt: {
          not: null,
        },
        credential: {
          isNot: null,
        },
      },
      data: {
        authVersion: { increment: 1 },
        status: UserStatus.ACTIVE,
      },
    });
  });

  it('returns false when no account was updated', async () => {
    transaction.user.updateMany.mockResolvedValue({
      count: 0,
    });

    await expect(repository.reactivateAccount(tx, userId)).resolves.toBe(false);
  });

  it('propagates database errors', async () => {
    transaction.user.updateMany.mockRejectedValue(
      new Error('Database unavailable'),
    );

    await expect(repository.reactivateAccount(tx, userId)).rejects.toThrow(
      'Database unavailable',
    );
  });
});
