import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../../generated/prisma/client.js';

import { UserStatus } from '../../../generated/prisma/enums.js';

import { AdminUserRestorationRepository } from './admin-user-restoration.repository.js';

describe('AdminUserRestorationRepository', () => {
  const repository = new AdminUserRestorationRepository();

  const deletedAt = new Date('2026-01-01T00:00:00Z');

  const transaction = {
    user: {
      findUnique: vi.fn(),
      updateMany: vi.fn(),
    },
    session: {
      updateMany: vi.fn(),
    },
    refreshToken: {
      updateMany: vi.fn(),
    },
    refreshTokenFamily: {
      updateMany: vi.fn(),
    },
    verificationToken: {
      updateMany: vi.fn(),
    },
    passwordResetToken: {
      updateMany: vi.fn(),
    },
  };

  const tx = transaction as unknown as Prisma.TransactionClient;

  const input = {
    userId: 'target-user',
    deletedAt,
    status: UserStatus.ACTIVE,
  };

  beforeEach(() => {
    vi.resetAllMocks();

    transaction.user.updateMany.mockResolvedValue({
      count: 1,
    });
  });

  it('clears deletion metadata and increments auth version', async () => {
    await expect(repository.restore(tx, input)).resolves.toBe(true);

    expect(transaction.user.updateMany).toHaveBeenCalledWith({
      where: {
        id: input.userId,
        deletedAt,
        status: UserStatus.DEACTIVATED,
      },
      data: {
        status: UserStatus.ACTIVE,
        deletedAt: null,
        deletedByUserId: null,
        deletionSource: null,
        deletionReason: null,
        statusBeforeDeletion: null,
        authVersion: {
          increment: 1,
        },
      },
    });
  });

  it('does not modify existing authentication records', async () => {
    await repository.restore(tx, input);

    expect(transaction.session.updateMany).not.toHaveBeenCalled();

    expect(transaction.refreshToken.updateMany).not.toHaveBeenCalled();

    expect(transaction.refreshTokenFamily.updateMany).not.toHaveBeenCalled();

    expect(transaction.verificationToken.updateMany).not.toHaveBeenCalled();

    expect(transaction.passwordResetToken.updateMany).not.toHaveBeenCalled();
  });

  it('reports a failed conditional update', async () => {
    transaction.user.updateMany.mockResolvedValue({
      count: 0,
    });

    await expect(repository.restore(tx, input)).resolves.toBe(false);
  });

  it.each([
    UserStatus.ACTIVE,
    UserStatus.SUSPENDED,
    UserStatus.PENDING_VERIFICATION,
    UserStatus.DEACTIVATED,
  ])('preserves the resolved restoration status %s', async (status) => {
    await repository.restore(tx, {
      ...input,
      status,
    });

    expect(transaction.user.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status,
        }),
      }),
    );
  });
});
