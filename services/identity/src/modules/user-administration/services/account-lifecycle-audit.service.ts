import { Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { AccountLifecycleAction } from '../../../generated/prisma/enums.js';

import type {
  AccountLifecycleResult,
  SuspendAccountInput,
} from '../types/account-lifecycle.types.js';

@Injectable()
export class AccountLifecycleAuditService {
  async recordSuspension(
    transaction: Prisma.TransactionClient,
    input: SuspendAccountInput,
    result: AccountLifecycleResult,
  ): Promise<void> {
    await transaction.accountLifecycleAuditEvent.create({
      data: {
        action: AccountLifecycleAction.ACCOUNT_SUSPENDED,

        actorUserId: input.actor.userId,

        actorSessionId: input.actor.sessionId,

        targetUserId: result.userId,

        previousStatus: result.previousStatus,

        resultingStatus: result.status,

        reason: input.reason,

        changed: result.changed,

        revokedSessions: result.revokedSessions,
      },

      select: {
        id: true,
      },
    });
  }
}
