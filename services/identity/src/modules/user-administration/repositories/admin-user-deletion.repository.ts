import { Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import {
  AccountDeletionSource,
  UserStatus,
  SessionStatus,
  SessionRevocationReason,
  RefreshTokenFamilyStatus,
  RefreshTokenRevocationReason,
} from '../../../generated/prisma/enums.js';

@Injectable()
export class AdminUserDeletionRepository {
  async markDeleted(
    transaction: Prisma.TransactionClient,
    input: {
      userId: string;
      actorUserId: string;
      reason: string;
      deletedAt: Date;
      previousStatus: UserStatus;
      deletionSource: AccountDeletionSource;
    },
  ): Promise<boolean> {
    const result = await transaction.user.updateMany({
      where: {
        id: input.userId,
        deletedAt: null,
        status: input.previousStatus,
      },
      data: {
        status: UserStatus.DEACTIVATED,
        statusBeforeDeletion: input.previousStatus,
        deletedAt: input.deletedAt,
        deletedByUserId: input.actorUserId,
        deletionSource: input.deletionSource,
        deletionReason: input.reason,
        authVersion: {
          increment: 1,
        },
      },
    });

    return result.count === 1;
  }

  async revokeAuthentication(
    transaction: Prisma.TransactionClient,
    userId: string,
    now: Date,
  ): Promise<number> {
    const sessions = await transaction.session.updateMany({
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

    await transaction.refreshTokenFamily.updateMany({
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

    await transaction.refreshToken.updateMany({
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

    await transaction.verificationToken.updateMany({
      where: {
        userId,
        consumedAt: null,
        revokedAt: null,
      },
      data: {
        revokedAt: now,
      },
    });

    await transaction.passwordResetToken.updateMany({
      where: {
        userId,
        consumedAt: null,
        revokedAt: null,
      },
      data: {
        revokedAt: now,
      },
    });

    return sessions.count;
  }
}
