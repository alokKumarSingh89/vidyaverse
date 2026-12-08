import { Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import type { AccountLifecycleAuditPage } from '../types/account-lifecycle-audit-read.types.js';

@Injectable()
export class AccountLifecycleAuditReadRepository {
  async list(
    transaction: Prisma.TransactionClient,
    where: Prisma.AccountLifecycleAuditEventWhereInput,
    limit: number,
    offset: number,
  ): Promise<AccountLifecycleAuditPage> {
    const total = await transaction.accountLifecycleAuditEvent.count({
      where,
    });

    const items = await transaction.accountLifecycleAuditEvent.findMany({
      where,

      select: {
        id: true,
        action: true,
        actorUserId: true,
        actorSessionId: true,
        targetUserId: true,
        targetSessionId: true,
        previousStatus: true,
        resultingStatus: true,
        reason: true,
        changed: true,
        revokedSessions: true,
        createdAt: true,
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
}
