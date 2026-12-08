import { describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../../generated/prisma/client.js';

import {
  AccountLifecycleAction,
  UserStatus,
} from '../../../generated/prisma/enums.js';

import { AccountLifecycleAuditService } from './account-lifecycle-audit.service.js';

describe('Administrative session revocation audit', () => {
  const input = {
    actor: {
      userId: '11111111-1111-4111-8111-111111111111',
      sessionId: '22222222-2222-4222-8222-222222222222',
    },
    targetUserId: '33333333-3333-4333-8333-333333333333',
    sessionId: '44444444-4444-4444-8444-444444444444',
    reason: 'Account security investigation',
  };

  const service = new AccountLifecycleAuditService();

  it.each([
    { sessionId: input.sessionId, count: 1 },
    { sessionId: input.sessionId, count: 0 },
    { sessionId: null, count: 5 },
    { sessionId: null, count: 0 },
  ])('records session revocation %j', async (testCase) => {
    const create = vi.fn().mockResolvedValue({
      id: 'audit-id',
    });

    const transaction = {
      accountLifecycleAuditEvent: { create },
    } as unknown as Prisma.TransactionClient;

    const { sessionId: _, ...baseInput } = input;

    await service.recordSessionRevocation(
      transaction,
      {
        ...baseInput,
        ...(testCase.sessionId !== null
          ? { sessionId: testCase.sessionId }
          : {}),
      },
      {
        success: true,
        userId: input.targetUserId,
        sessionId: testCase.sessionId,
        previousStatus: UserStatus.ACTIVE,
        status: UserStatus.ACTIVE,
        changed: testCase.count > 0,
        revokedSessions: testCase.count,
      },
    );

    expect(create).toHaveBeenCalledWith({
      data: {
        action: AccountLifecycleAction.SESSIONS_REVOKED,
        actorUserId: input.actor.userId,
        actorSessionId: input.actor.sessionId,
        targetUserId: input.targetUserId,
        targetSessionId: testCase.sessionId,
        previousStatus: UserStatus.ACTIVE,
        resultingStatus: UserStatus.ACTIVE,
        reason: input.reason,
        changed: testCase.count > 0,
        revokedSessions: testCase.count,
      },
      select: {
        id: true,
      },
    });
  });
});
