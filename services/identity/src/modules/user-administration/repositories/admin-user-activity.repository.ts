import { Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { SessionStatus } from '../../../generated/prisma/enums.js';

import type {
  AdminUserSessionSummary,
  AdminUserDeviceSummary,
} from '../types/admin-user-details.types.js';

@Injectable()
export class AdminUserActivityRepository {
  async getSessionSummary(
    transaction: Prisma.TransactionClient,
    userId: string,
    now: Date,
  ): Promise<AdminUserSessionSummary> {
    const total = await transaction.session.count({
      where: { userId },
    });

    const active = await transaction.session.count({
      where: {
        userId,
        status: SessionStatus.ACTIVE,
        revokedAt: null,
        expiresAt: { gt: now },
        absoluteExpiresAt: { gt: now },
        device: {
          revokedAt: null,
        },
      },
    });

    const revoked = await transaction.session.count({
      where: {
        userId,
        status: SessionStatus.REVOKED,
      },
    });

    const expired = await transaction.session.count({
      where: {
        userId,
        OR: [
          {
            status: SessionStatus.EXPIRED,
          },
          {
            status: SessionStatus.ACTIVE,
            revokedAt: null,
            OR: [
              { expiresAt: { lte: now } },
              { absoluteExpiresAt: { lte: now } },
            ],
          },
        ],
      },
    });

    return {
      total,
      active,
      revoked,
      expired,
    };
  }

  async getDeviceSummary(
    transaction: Prisma.TransactionClient,
    userId: string,
  ): Promise<AdminUserDeviceSummary> {
    const total = await transaction.device.count({
      where: { userId },
    });

    const active = await transaction.device.count({
      where: {
        userId,
        revokedAt: null,
      },
    });

    const revoked = await transaction.device.count({
      where: {
        userId,
        revokedAt: { not: null },
      },
    });

    return {
      total,
      active,
      revoked,
    };
  }
}
