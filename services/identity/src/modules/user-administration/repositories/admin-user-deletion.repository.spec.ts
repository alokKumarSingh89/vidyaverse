import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../../generated/prisma/client.js';

import {
  AccountDeletionSource,
  UserStatus,
  SessionStatus,
  SessionRevocationReason,
  RefreshTokenFamilyStatus,
  RefreshTokenRevocationReason,
} from '../../../generated/prisma/enums.js';

import { AdminUserDeletionRepository } from './admin-user-deletion.repository.js';

describe('AdminUserDeletionRepository', () => {
  const userId = 'target-user';
  const actorUserId = 'actor-user';

  const now = new Date('2026-01-01T00:00:00Z');

  const transaction = {
    user: {
      updateMany: vi.fn(),
      delete: vi.fn(),
      deleteMany: vi.fn(),
    },
    session: {
      updateMany: vi.fn(),
    },
    refreshTokenFamily: {
      updateMany: vi.fn(),
    },
    refreshToken: {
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

  const repository = new AdminUserDeletionRepository();

  const input = {
    userId,
    actorUserId,
    reason: 'Account closure',
    deletedAt: now,
    previousStatus: UserStatus.ACTIVE,
    deletionSource: AccountDeletionSource.ADMINISTRATION,
  };

  beforeEach(() => {
    vi.resetAllMocks();

    transaction.user.updateMany.mockResolvedValue({
      count: 1,
    });

    transaction.session.updateMany.mockResolvedValue({
      count: 2,
    });
  });

  it('soft deletes without removing the user', async () => {
    await expect(repository.markDeleted(tx, input)).resolves.toBe(true);

    expect(transaction.user.updateMany).toHaveBeenCalledWith({
      where: {
        id: userId,
        deletedAt: null,
        status: UserStatus.ACTIVE,
      },
      data: {
        status: UserStatus.DEACTIVATED,
        statusBeforeDeletion: UserStatus.ACTIVE,
        deletedAt: now,
        deletedByUserId: actorUserId,
        deletionSource: AccountDeletionSource.ADMINISTRATION,
        deletionReason: input.reason,
        authVersion: {
          increment: 1,
        },
      },
    });

    expect(transaction.user.delete).not.toHaveBeenCalled();

    expect(transaction.user.deleteMany).not.toHaveBeenCalled();
  });

  it.each([
    UserStatus.ACTIVE,
    UserStatus.SUSPENDED,
    UserStatus.PENDING_VERIFICATION,
    UserStatus.DEACTIVATED,
  ])('preserves the previous account status: %s', async (status) => {
    await expect(
      repository.markDeleted(tx, {
        ...input,
        previousStatus: status,
      }),
    ).resolves.toBe(true);

    expect(transaction.user.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: userId,
          deletedAt: null,
          status,
        }),
        data: expect.objectContaining({
          status: UserStatus.DEACTIVATED,
          statusBeforeDeletion: status,
        }),
      }),
    );
  });

  it('reports an unsuccessful conditional update', async () => {
    transaction.user.updateMany.mockResolvedValue({
      count: 0,
    });

    await expect(repository.markDeleted(tx, input)).resolves.toBe(false);
  });

  it('revokes active sessions with a deletion reason', async () => {
    await expect(
      repository.revokeAuthentication(tx, userId, now),
    ).resolves.toBe(2);

    expect(transaction.session.updateMany).toHaveBeenCalledWith({
      where: {
        userId,
        status: SessionStatus.ACTIVE,
        revokedAt: null,
      },
      data: {
        status: SessionStatus.REVOKED,
        revokedAt: now,
        revocationReason: SessionRevocationReason.ACCOUNT_DELETED,
      },
    });
  });

  it('revokes active refresh token families', async () => {
    await repository.revokeAuthentication(tx, userId, now);

    expect(transaction.refreshTokenFamily.updateMany).toHaveBeenCalledWith({
      where: {
        session: {
          userId,
        },
        status: RefreshTokenFamilyStatus.ACTIVE,
      },
      data: {
        status: RefreshTokenFamilyStatus.REVOKED,
        revokedAt: now,
        revocationReason: RefreshTokenRevocationReason.ACCOUNT_DELETED,
      },
    });
  });

  it('revokes outstanding refresh tokens', async () => {
    await repository.revokeAuthentication(tx, userId, now);

    expect(transaction.refreshToken.updateMany).toHaveBeenCalledWith({
      where: {
        family: {
          session: {
            userId,
          },
        },
        revokedAt: null,
      },
      data: {
        revokedAt: now,
      },
    });
  });

  it('invalidates outstanding verification tokens', async () => {
    await repository.revokeAuthentication(tx, userId, now);

    expect(transaction.verificationToken.updateMany).toHaveBeenCalledWith({
      where: {
        userId,
        consumedAt: null,
        revokedAt: null,
      },
      data: {
        revokedAt: now,
      },
    });
  });

  it('invalidates outstanding password reset tokens', async () => {
    await repository.revokeAuthentication(tx, userId, now);

    expect(transaction.passwordResetToken.updateMany).toHaveBeenCalledWith({
      where: {
        userId,
        consumedAt: null,
        revokedAt: null,
      },
      data: {
        revokedAt: now,
      },
    });
  });
});
