import { ConflictException, NotFoundException } from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../../generated/prisma/client.js';

import {
  assertOrdinaryAdministrativeReadTarget,
  assertOrdinaryAdministrativeTarget,
} from './child-account-protection.util.js';

describe('Administrative child-account read protection', () => {
  const targetUserId = '11111111-1111-4111-8111-111111111111';

  const notFoundMessage = 'User not found';

  const transaction = {
    childProfile: {
      findUnique: vi.fn(),
    },
  };

  const tx = transaction as unknown as Prisma.TransactionClient;

  beforeEach(() => {
    vi.resetAllMocks();

    transaction.childProfile.findUnique.mockResolvedValue(null);
  });

  it('allows ordinary accounts', async () => {
    await expect(
      assertOrdinaryAdministrativeReadTarget(tx, targetUserId, notFoundMessage),
    ).resolves.toBeUndefined();
  });

  it('rejects protected child accounts with 404', async () => {
    transaction.childProfile.findUnique.mockResolvedValue({
      userId: targetUserId,
    });

    await expect(
      assertOrdinaryAdministrativeReadTarget(tx, targetUserId, notFoundMessage),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('uses the supplied ordinary not-found message', async () => {
    transaction.childProfile.findUnique.mockResolvedValue({
      userId: targetUserId,
    });

    await expect(
      assertOrdinaryAdministrativeReadTarget(tx, targetUserId, notFoundMessage),
    ).rejects.toThrow(notFoundMessage);
  });

  it('queries only the child classification identifier', async () => {
    await assertOrdinaryAdministrativeReadTarget(
      tx,
      targetUserId,
      notFoundMessage,
    );

    expect(transaction.childProfile.findUnique).toHaveBeenCalledExactlyOnceWith(
      {
        where: {
          userId: targetUserId,
        },
        select: {
          userId: true,
        },
      },
    );
  });

  it('does not depend on guardian relationship status', async () => {
    transaction.childProfile.findUnique.mockResolvedValue({
      userId: targetUserId,
    });

    await expect(
      assertOrdinaryAdministrativeReadTarget(tx, targetUserId, notFoundMessage),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(transaction.childProfile.findUnique).toHaveBeenCalledWith({
      where: {
        userId: targetUserId,
      },
      select: {
        userId: true,
      },
    });
  });

  it('does not silently allow access after a database failure', async () => {
    const error = new Error('Database unavailable');

    transaction.childProfile.findUnique.mockRejectedValue(error);

    await expect(
      assertOrdinaryAdministrativeReadTarget(tx, targetUserId, notFoundMessage),
    ).rejects.toBe(error);
  });

  it('preserves existing mutation protection', async () => {
    transaction.childProfile.findUnique.mockResolvedValue({
      userId: targetUserId,
    });

    await expect(
      assertOrdinaryAdministrativeTarget(tx, targetUserId),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
