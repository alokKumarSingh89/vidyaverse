import { Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import type { RecordPublicationAuditInput } from '../types/publication-audit.types.js';

@Injectable()
export class PublicationAuditRepository {
  async append(tx: Prisma.TransactionClient, input: RecordPublicationAuditInput): Promise<void> {
    await tx.curriculumPublicationAuditEvent.create({
      data: {
        curriculumId: input.curriculumId,
        curriculumVersionId: input.curriculumVersionId,
        actorUserId: input.actorUserId,
        operationId: input.operationId,
        action: input.action,
        previousStatus: input.previousStatus,
        resultingStatus: input.resultingStatus,
        replacementVersionId: input.replacementVersionId ?? null,
      },
    });
  }
}
