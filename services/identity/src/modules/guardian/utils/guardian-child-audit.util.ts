import type { Prisma } from '../../../generated/prisma/client.js';

import type { GuardianChildAuditAction } from '../../../generated/prisma/enums.js';

import type { GuardianActor } from '../services/guardian-authorization.service.js';

export interface GuardianChildAuditInput {
  readonly relationshipId: string;
  readonly actor: GuardianActor;
  readonly action: GuardianChildAuditAction;
  readonly changed: boolean;
}

export async function recordGuardianChildAudit(
  transaction: Prisma.TransactionClient,
  input: GuardianChildAuditInput,
): Promise<void> {
  await transaction.guardianChildAuditEvent.create({
    data: {
      relationshipId: input.relationshipId,
      actorUserId: input.actor.userId,
      actorSessionId: input.actor.sessionId,
      action: input.action,
      changed: input.changed,
    },
    select: {
      id: true,
    },
  });
}
