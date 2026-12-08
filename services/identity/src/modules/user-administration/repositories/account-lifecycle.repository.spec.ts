import type { Prisma } from '../../../generated/prisma/client.js';

import {
  RoleCode,
  UserStatus,
  SessionStatus,
  SessionRevocationReason,
} from '../../../generated/prisma/enums.js';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AccountLifecycleRepository } from './account-lifecycle.repository.js';

describe('AccountLifecycleRepository', () => {
  const userId = '11111111-1111-4111-8111-111111111111';

  const transaction = {
    user: {
      updateMany: vi.fn(),
    },
    userRole: {
      count: vi.fn(),
    },
    $executeRaw: vi.fn(),
  };

  const tx = transaction as unknown as Prisma.TransactionClient;

  const repository = new AccountLifecycleRepository();

  beforeEach(() => {
    vi.resetAllMocks();

    transaction.user.updateMany.mockResolvedValue({ count: 1 });

    transaction.userRole.count.mockResolvedValue(2);

    transaction.$executeRaw.mockResolvedValue(3);
  });

  it('conditionally suspends ACTIVE accounts', async () => {
    await expect(repository.suspendAccount(tx, userId)).resolves.toBe(true);

    expect(transaction.user.updateMany).toHaveBeenCalledWith({
      where: {
        id: userId,
        status: UserStatus.ACTIVE,
      },
      data: {
        authVersion: { increment: 1 },
        status: UserStatus.SUSPENDED,
      },
    });
  });

  it('returns false when no account was updated', async () => {
    transaction.user.updateMany.mockResolvedValue({ count: 0 });

    await expect(repository.suspendAccount(tx, userId)).resolves.toBe(false);
  });

  it('counts only other eligible SUPER_ADMIN accounts', async () => {
    await expect(
      repository.countOtherEligibleSuperAdmins(tx, userId),
    ).resolves.toBe(2);

    expect(transaction.userRole.count).toHaveBeenCalledWith({
      where: {
        userId: {
          not: userId,
        },
        role: {
          code: RoleCode.SUPER_ADMIN,
        },
        user: {
          status: UserStatus.ACTIVE,
          email: {
            not: null,
          },
          emailVerifiedAt: {
            not: null,
          },
          credential: {
            isNot: null,
          },
        },
      },
    });
  });

  it('revokes only target account active sessions', async () => {
    await expect(repository.revokeSessions(tx, userId)).resolves.toBe(3);

    const [strings, ...values] = transaction.$executeRaw.mock.calls[0];

    const sql = strings.join('?');

    expect(sql).toContain('UPDATE sessions');
    expect(sql).toContain('user_id =');
    expect(sql).toContain('revoked_at IS NULL');

    expect(values).toEqual([
      SessionStatus.REVOKED,
      SessionRevocationReason.ACCOUNT_SUSPENDED,
      userId,
      SessionStatus.ACTIVE,
    ]);
  });

  it('revokes outstanding password reset tokens', async () => {
    await expect(
      repository.revokePasswordResetTokens(tx, userId),
    ).resolves.toBe(3);

    const [strings, ...values] = transaction.$executeRaw.mock.calls[0];

    const sql = strings.join('?');

    expect(sql).toContain('UPDATE password_reset_tokens');

    expect(sql).toContain('consumed_at IS NULL');
    expect(sql).toContain('revoked_at IS NULL');
    expect(values).toEqual([userId]);
  });

  it('propagates database errors', async () => {
    transaction.$executeRaw.mockRejectedValue(
      new Error('Database unavailable'),
    );

    await expect(repository.revokeSessions(tx, userId)).rejects.toThrow(
      'Database unavailable',
    );
  });
});
