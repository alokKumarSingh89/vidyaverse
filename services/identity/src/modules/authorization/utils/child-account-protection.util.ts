import { ConflictException } from '@nestjs/common';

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
