import { Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import {
  RoleCode,
  UserStatus,
  SessionStatus,
  SessionRevocationReason,
} from '../../../generated/prisma/enums.js';

@Injectable()
export class AccountLifecycleRepository {
  async suspendAccount(
    transaction: Prisma.TransactionClient,
    userId: string,
  ): Promise<boolean> {
    const result = await transaction.user.updateMany({
      where: {
        id: userId,
        status: UserStatus.ACTIVE,
      },
      data: {
        authVersion: { increment: 1 },
        status: UserStatus.SUSPENDED,
      },
    });

    return result.count === 1;
  }

  async countOtherEligibleSuperAdmins(
    transaction: Prisma.TransactionClient,
    targetUserId: string,
  ): Promise<number> {
    return transaction.userRole.count({
      where: {
        userId: {
          not: targetUserId,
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
  }

  async revokeSessions(
    transaction: Prisma.TransactionClient,
    userId: string,
  ): Promise<number> {
    return transaction.$executeRaw`
      UPDATE sessions
      SET
        status = ${SessionStatus.REVOKED}::"SessionStatus",
        revoked_at = clock_timestamp(),
        revocation_reason =
          ${SessionRevocationReason.ACCOUNT_SUSPENDED}::"SessionRevocationReason",
        updated_at = clock_timestamp()
      WHERE
        user_id = ${userId}::uuid
        AND status = ${SessionStatus.ACTIVE}::"SessionStatus"
        AND revoked_at IS NULL
    `;
  }

  async revokePasswordResetTokens(
    transaction: Prisma.TransactionClient,
    userId: string,
  ): Promise<number> {
    return transaction.$executeRaw`
      UPDATE password_reset_tokens
      SET revoked_at = clock_timestamp()
      WHERE
        user_id = ${userId}::uuid
        AND consumed_at IS NULL
        AND revoked_at IS NULL
    `;
  }
}
