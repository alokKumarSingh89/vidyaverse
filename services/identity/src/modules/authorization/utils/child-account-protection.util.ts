import { ConflictException, NotFoundException } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

/**
 * Prevents generic administrative mutations of guardian-managed
 * child accounts until dedicated child administration policies
 * have been approved.
 *
 * Must be called inside the existing authorization transaction,
 * after acquiring the authorization and target-user locks.
 */
export async function assertOrdinaryAdministrativeTarget(
  transaction: Prisma.TransactionClient,
  targetUserId: string,
): Promise<void> {
  const childProfile = await transaction.childProfile.findUnique({
    where: {
      userId: targetUserId,
    },
    select: {
      userId: true,
    },
  });

  if (childProfile !== null) {
    throw new ConflictException(
      'Child accounts require a dedicated administration workflow',
    );
  }
}

/**
 * Prevents ordinary administrative read operations from exposing
 * protected child accounts.
 *
 * A protected child account is indistinguishable from a missing
 * account through ordinary administrative read endpoints.
 *
 * Call after actor authorization and target-user locking,
 * inside the existing authorization transaction.
 */
export async function assertOrdinaryAdministrativeReadTarget(
  transaction: Prisma.TransactionClient,
  targetUserId: string,
  notFoundMessage: string,
): Promise<void> {
  const childProfile = await transaction.childProfile.findUnique({
    where: {
      userId: targetUserId,
    },
    select: {
      userId: true,
    },
  });

  if (childProfile !== null) {
    throw new NotFoundException(notFoundMessage);
  }
}
