import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../../generated/prisma/client.js';

import { GuardianChildAuditAction } from '../../../generated/prisma/enums.js';

import { recordGuardianChildAudit } from './guardian-child-audit.util.js';

describe('recordGuardianChildAudit', () => {
  const create = vi.fn();

  const transaction = {
    guardianChildAuditEvent: {
      create,
    },
  } as unknown as Prisma.TransactionClient;

  const input = {
    relationshipId: 'relationship-id',
    actor: {
      userId: 'guardian-id',
      sessionId: 'session-id',
    },
    action: GuardianChildAuditAction.CHILD_CREATED,
    changed: true,
  };

  beforeEach(() => {
    vi.resetAllMocks();

    create.mockResolvedValue({
      id: 'audit-id',
    });
  });

  it.each(Object.values(GuardianChildAuditAction))(
    'records audit action %s',
    async (action) => {
      await recordGuardianChildAudit(transaction, {
        ...input,
        action,
      });

      expect(create).toHaveBeenCalledExactlyOnceWith({
        data: {
          relationshipId: input.relationshipId,
          actorUserId: input.actor.userId,
          actorSessionId: input.actor.sessionId,
          action,
          changed: true,
        },
        select: {
          id: true,
        },
      });
    },
  );

  it('preserves unchanged operation status', async () => {
    await recordGuardianChildAudit(transaction, {
      ...input,
      action: GuardianChildAuditAction.CHILD_UPDATED,
      changed: false,
    });

    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        changed: false,
      }),
      select: {
        id: true,
      },
    });
  });

  it('does not persist additional actor metadata', async () => {
    const actor = {
      ...input.actor,
      accessToken: 'must-not-be-persisted',
      email: 'private@example.test',
    };

    await recordGuardianChildAudit(transaction, {
      ...input,
      actor,
    });

    expect(create).toHaveBeenCalledWith({
      data: {
        relationshipId: input.relationshipId,
        actorUserId: input.actor.userId,
        actorSessionId: input.actor.sessionId,
        action: input.action,
        changed: true,
      },
      select: {
        id: true,
      },
    });
  });

  it('propagates database insertion failures', async () => {
    const error = new Error('Audit insertion failed');

    create.mockRejectedValue(error);

    await expect(recordGuardianChildAudit(transaction, input)).rejects.toBe(
      error,
    );
  });
});
