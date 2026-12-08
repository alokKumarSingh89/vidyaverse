import type { Prisma } from '../../../generated/prisma/client.js';

import {
  AccountLifecycleAction,
  UserStatus,
} from '../../../generated/prisma/enums.js';

import { describe, expect, it, vi } from 'vitest';

import { AccountLifecycleAuditService } from './account-lifecycle-audit.service.js';

describe('AccountLifecycleAuditService', () => {
  const input = {
    actor: {
      userId: '11111111-1111-4111-8111-111111111111',
      sessionId: '22222222-2222-4222-8222-222222222222',
    },
    targetUserId: '33333333-3333-4333-8333-333333333333',
    reason: 'Account security investigation',
  };

  const result = {
    success: true as const,
    userId: input.targetUserId,
    previousStatus: UserStatus.ACTIVE,
    status: UserStatus.SUSPENDED,
    changed: true,
    revokedSessions: 3,
  };

  it('persists only allowlisted audit fields', async () => {
    const create = vi.fn().mockResolvedValue({
      id: 'audit-id',
    });

    const transaction = {
      accountLifecycleAuditEvent: {
        create,
      },
    } as unknown as Prisma.TransactionClient;

    const service = new AccountLifecycleAuditService();

    await service.recordSuspension(transaction, input, result);

    expect(create).toHaveBeenCalledWith({
      data: {
        action: AccountLifecycleAction.ACCOUNT_SUSPENDED,
        actorUserId: input.actor.userId,
        actorSessionId: input.actor.sessionId,
        targetUserId: input.targetUserId,
        previousStatus: UserStatus.ACTIVE,
        resultingStatus: UserStatus.SUSPENDED,
        reason: input.reason,
        changed: true,
        revokedSessions: 3,
      },
      select: {
        id: true,
      },
    });
  });

  it('propagates audit persistence errors', async () => {
    const transaction = {
      accountLifecycleAuditEvent: {
        create: vi
          .fn()
          .mockRejectedValue(new Error('Audit persistence failure')),
      },
    } as unknown as Prisma.TransactionClient;

    const service = new AccountLifecycleAuditService();

    await expect(
      service.recordSuspension(transaction, input, result),
    ).rejects.toThrow('Audit persistence failure');
  });
});
