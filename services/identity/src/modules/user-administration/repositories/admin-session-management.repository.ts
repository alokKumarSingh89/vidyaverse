import { Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import {
  SessionStatus,
  SessionRevocationReason,
} from '../../../generated/prisma/enums.js';

import type { AdminSessionListResult } from '../types/admin-session-management.types.js';

@Injectable()
export class AdminSessionManagementRepository {
  async listSessions(
    transaction: Prisma.TransactionClient,
    userId: string,
    limit: number,
    offset: number,
  ): Promise<AdminSessionListResult> {
    const where = { userId };

    const total = await transaction.session.count({
      where,
    });

    const items = await transaction.session.findMany({
      where,
      select: {
        id: true,
        deviceId: true,
        status: true,
        createdAt: true,
        expiresAt: true,
        absoluteExpiresAt: true,
        revokedAt: true,
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: offset,
      take: limit,
    });

    return {
      items,
      pagination: {
        limit,
        offset,
        total,
        hasMore: offset + items.length < total,
      },
    };
  }

  async sessionExists(
    transaction: Prisma.TransactionClient,
    userId: string,
    sessionId: string,
  ): Promise<boolean> {
    const session = await transaction.session.findFirst({
      where: {
        id: sessionId,
        userId,
      },
      select: {
        id: true,
      },
    });

    return session !== null;
  }

  async revokeSession(
    transaction: Prisma.TransactionClient,
    userId: string,
    sessionId: string,
  ): Promise<number> {
    return transaction.$executeRaw`
      UPDATE sessions
      SET
        status = ${SessionStatus.REVOKED}::"SessionStatus",
        revoked_at = clock_timestamp(),
        revocation_reason =
          ${SessionRevocationReason.SECURITY_POLICY}::"SessionRevocationReason",
        updated_at = clock_timestamp()
      WHERE
        id = ${sessionId}::uuid
        AND user_id = ${userId}::uuid
        AND status = ${SessionStatus.ACTIVE}::"SessionStatus"
        AND revoked_at IS NULL
    `;
  }

  async revokeAllSessions(
    transaction: Prisma.TransactionClient,
    userId: string,
  ): Promise<number> {
    return transaction.$executeRaw`
      UPDATE sessions
      SET
        status = ${SessionStatus.REVOKED}::"SessionStatus",
        revoked_at = clock_timestamp(),
        revocation_reason =
          ${SessionRevocationReason.SECURITY_POLICY}::"SessionRevocationReason",
        updated_at = clock_timestamp()
      WHERE
        user_id = ${userId}::uuid
        AND status = ${SessionStatus.ACTIVE}::"SessionStatus"
        AND revoked_at IS NULL
    `;
  }
}
