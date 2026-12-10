import { Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { buildAccountLifecycleAuditPrivacyFilter } from '../../authorization/utils/child-audit-privacy.util.js';

import type { AccountLifecycleAuditPage } from '../types/account-lifecycle-audit-read.types.js';

@Injectable()
export class AccountLifecycleAuditReadRepository {
  async list(
    transaction: Prisma.TransactionClient,
    where: Prisma.AccountLifecycleAuditEventWhereInput,
    limit: number,
    offset: number,
  ): Promise<AccountLifecycleAuditPage> {
    const protectedChildren = await transaction.childProfile.findMany({
      select: {
        userId: true,
      },
    });

    const childUserIds = protectedChildren.map((child) => child.userId);

    const effectiveWhere: Prisma.AccountLifecycleAuditEventWhereInput =
      childUserIds.length === 0
        ? where
        : {
            AND: [where, buildAccountLifecycleAuditPrivacyFilter(childUserIds)],
          };

    const total = await transaction.accountLifecycleAuditEvent.count({
      where: effectiveWhere,
    });

    const items = await transaction.accountLifecycleAuditEvent.findMany({
      where: effectiveWhere,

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
