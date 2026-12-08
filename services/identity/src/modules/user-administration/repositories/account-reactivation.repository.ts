import { Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { UserStatus } from '../../../generated/prisma/enums.js';

import type { ReactivationEligibility } from '../utils/account-reactivation-policy.util.js';

@Injectable()
export class AccountReactivationRepository {
  async getEligibility(
    transaction: Prisma.TransactionClient,
    userId: string,
  ): Promise<ReactivationEligibility | null> {
    const user = await transaction.user.findUnique({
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

    if (!user) {
      return null;
    }

    return {
      emailVerifiedAt: user.emailVerifiedAt,
      hasCredential: user.credential !== null,
    };
  }

  async reactivateAccount(
    transaction: Prisma.TransactionClient,
    userId: string,
  ): Promise<boolean> {
    const result = await transaction.user.updateMany({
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

    return result.count === 1;
  }
}
