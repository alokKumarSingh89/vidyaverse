import { ConflictException } from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../../generated/prisma/client.js';

import { assertOrdinaryAdministrativeTarget } from './child-account-protection.util.js';

describe('assertOrdinaryAdministrativeTarget', () => {
  const targetUserId = 'child-user-id';

  const findUnique = vi.fn();

  const transaction = {
    childProfile: {
      findUnique,
    },
  } as unknown as Prisma.TransactionClient;

  beforeEach(() => {
    vi.resetAllMocks();

    findUnique.mockResolvedValue(null);
  });

  it('allows an ordinary administrative target', async () => {
    await expect(
      assertOrdinaryAdministrativeTarget(transaction, targetUserId),
    ).resolves.toBeUndefined();
  });

  it('rejects a guardian-managed child account', async () => {
    findUnique.mockResolvedValue({
      userId: targetUserId,
    });

    await expect(
      assertOrdinaryAdministrativeTarget(transaction, targetUserId),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('queries the exact target account', async () => {
    await assertOrdinaryAdministrativeTarget(transaction, targetUserId);

    expect(findUnique).toHaveBeenCalledExactlyOnceWith({
      where: {
        userId: targetUserId,
      },
      select: {
        userId: true,
      },
    });
  });

  it('does not depend on roles or account status', async () => {
    findUnique.mockResolvedValue({
      userId: targetUserId,
    });

    await expect(
      assertOrdinaryAdministrativeTarget(transaction, targetUserId),
    ).rejects.toThrow(
      'Child accounts require a dedicated administration workflow',
    );
  });

  it('fails closed when the database query fails', async () => {
    const error = new Error('Database unavailable');

    findUnique.mockRejectedValue(error);

    await expect(
      assertOrdinaryAdministrativeTarget(transaction, targetUserId),
    ).rejects.toBe(error);
  });

  it('uses the supplied transaction for every lookup', async () => {
    await assertOrdinaryAdministrativeTarget(transaction, 'first-user');

    await assertOrdinaryAdministrativeTarget(transaction, 'second-user');

    expect(findUnique).toHaveBeenCalledTimes(2);

    expect(findUnique).toHaveBeenNthCalledWith(1, {
      where: {
        userId: 'first-user',
      },
      select: {
        userId: true,
      },
    });

    expect(findUnique).toHaveBeenNthCalledWith(2, {
      where: {
        userId: 'second-user',
      },
      select: {
        userId: true,
      },
    });
  });
});
