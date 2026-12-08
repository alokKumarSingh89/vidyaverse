import { describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../../generated/prisma/client.js';

import {
  AccountLifecycleAction,
  UserStatus,
} from '../../../generated/prisma/enums.js';

import { AccountLifecycleAuditService } from './account-lifecycle-audit.service.js';

describe('Account reactivation audit', () => {
  const input = {
    actor: {
      userId: '11111111-1111-4111-8111-111111111111',
      sessionId: '22222222-2222-4222-8222-222222222222',
    },
    targetUserId: '33333333-3333-4333-8333-333333333333',
    reason: 'Account investigation completed',
  };

  const result = {
    success: true as const,
    userId: input.targetUserId,
    previousStatus: UserStatus.SUSPENDED,
    status: UserStatus.ACTIVE,
    changed: true,
    revokedSessions: 0,
  };

  const service = new AccountLifecycleAuditService();

  it('records reactivation with allowlisted fields', async () => {
    const create = vi.fn().mockResolvedValue({
      id: 'audit-id',
    });

    const transaction = {
      accountLifecycleAuditEvent: {
        create,
      },
    } as unknown as Prisma.TransactionClient;

    await service.recordReactivation(transaction, input, result);

    expect(create).toHaveBeenCalledWith({
      data: {
        action: AccountLifecycleAction.ACCOUNT_REACTIVATED,
        actorUserId: input.actor.userId,
        actorSessionId: input.actor.sessionId,
        targetUserId: input.targetUserId,
        previousStatus: UserStatus.SUSPENDED,
        resultingStatus: UserStatus.ACTIVE,
        reason: input.reason,
        changed: true,
        revokedSessions: 0,
      },
      select: {
        id: true,
      },
    });
  });

  it('records idempotent reactivation', async () => {
    const create = vi.fn().mockResolvedValue({
      id: 'audit-id',
    });

    const transaction = {
      accountLifecycleAuditEvent: {
        create,
      },
    } as unknown as Prisma.TransactionClient;

    await service.recordReactivation(transaction, input, {
      ...result,
      previousStatus: UserStatus.ACTIVE,
      changed: false,
    });

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: AccountLifecycleAction.ACCOUNT_REACTIVATED,
          previousStatus: UserStatus.ACTIVE,
          resultingStatus: UserStatus.ACTIVE,
          changed: false,
          revokedSessions: 0,
        }),
      }),
    );
  });

  it('propagates audit persistence failures', async () => {
    const transaction = {
      accountLifecycleAuditEvent: {
        create: vi.fn().mockRejectedValue(new Error('Audit failure')),
      },
    } as unknown as Prisma.TransactionClient;

    await expect(
      service.recordReactivation(transaction, input, result),
    ).rejects.toThrow('Audit failure');
  });
});
