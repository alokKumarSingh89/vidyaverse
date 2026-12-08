import { Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { AccountLifecycleAction } from '../../../generated/prisma/enums.js';

import type {
  AccountLifecycleResult,
  SuspendAccountInput,
} from '../types/account-lifecycle.types.js';

import type { ReactivateAccountInput } from '../types/account-reactivation.types.js';

import type {
  AdminSessionRevocationInput,
  AdminSessionRevocationResult,
} from '../types/admin-session-management.types.js';

@Injectable()
export class AccountLifecycleAuditService {
  async recordSuspension(
    transaction: Prisma.TransactionClient,
    input: SuspendAccountInput,
    result: AccountLifecycleResult,
  ): Promise<void> {
    await this.record(
      transaction,
      AccountLifecycleAction.ACCOUNT_SUSPENDED,
      input,
      result,
    );
  }

  async recordReactivation(
    transaction: Prisma.TransactionClient,
    input: ReactivateAccountInput,
    result: AccountLifecycleResult,
  ): Promise<void> {
    await this.record(
      transaction,
      AccountLifecycleAction.ACCOUNT_REACTIVATED,
      input,
      result,
    );
  }

  async recordSessionRevocation(
    transaction: Prisma.TransactionClient,
    input: AdminSessionRevocationInput,
    result: AdminSessionRevocationResult,
  ): Promise<void> {
    await this.record(
      transaction,
      AccountLifecycleAction.SESSIONS_REVOKED,
      input,
      result,
      result.sessionId,
    );
  }

  private async record(
    transaction: Prisma.TransactionClient,
    action: AccountLifecycleAction,
    input: SuspendAccountInput,
    result: AccountLifecycleResult,
    targetSessionId?: string | null,
  ): Promise<void> {
    await transaction.accountLifecycleAuditEvent.create({
      data: {
        action,
        actorUserId: input.actor.userId,
        actorSessionId: input.actor.sessionId,
        targetUserId: result.userId,
        previousStatus: result.previousStatus,
        resultingStatus: result.status,
        reason: input.reason,
        changed: result.changed,
        revokedSessions: result.revokedSessions,
        ...(targetSessionId !== undefined ? { targetSessionId } : {}),
      },
      select: {
        id: true,
      },
    });
  }
}
