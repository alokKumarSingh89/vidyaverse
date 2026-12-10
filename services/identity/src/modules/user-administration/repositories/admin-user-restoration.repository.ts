import { Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { UserStatus } from '../../../generated/prisma/enums.js';

@Injectable()
export class AdminUserRestorationRepository {
  async findTarget(transaction: Prisma.TransactionClient, userId: string) {
    return transaction.user.findUnique({
      where: {
        id: userId,
      },
      select: {
        id: true,
        email: true,
        emailVerifiedAt: true,
        status: true,
        deletedAt: true,
        statusBeforeDeletion: true,
        credential: {
          select: {
            id: true,
          },
        },
      },
    });
  }

  async restore(
    transaction: Prisma.TransactionClient,
    input: {
      userId: string;
      deletedAt: Date;
      status: UserStatus;
    },
  ): Promise<boolean> {
    const result = await transaction.user.updateMany({
      where: {
        id: input.userId,
        deletedAt: input.deletedAt,
        status: UserStatus.DEACTIVATED,
      },
      data: {
        status: input.status,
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

    return result.count === 1;
  }
}
