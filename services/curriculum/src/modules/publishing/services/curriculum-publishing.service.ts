import { randomUUID } from 'node:crypto';

import { BadRequestException, ConflictException, Inject, Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { CurriculumStatus } from '../../../generated/prisma/enums.js';

import { CurriculumTransactionService } from '../../curriculum-version/services/curriculum-transaction.service.js';

import { assertCurriculumTransition } from '../../curriculum-version/utils/curriculum-lifecycle.util.js';

import { PublicationValidationService } from './publication-validation.service.js';

import { PublicationAuditService } from './publication-audit.service.js';

import type {
  CurriculumTransitionInput,
  CurriculumTransitionResult,
} from '../types/curriculum-publishing.types.js';

@Injectable()
export class CurriculumPublishingService {
  constructor(
    @Inject(CurriculumTransactionService)
    private readonly transactions: CurriculumTransactionService,

    @Inject(PublicationValidationService)
    private readonly validation: PublicationValidationService,

    @Inject(PublicationAuditService)
    private readonly audit: PublicationAuditService,
  ) {}

  submitForReview(input: CurriculumTransitionInput) {
    return this.transition(input, CurriculumStatus.IN_REVIEW);
  }

  approve(input: CurriculumTransitionInput) {
    return this.transition(input, CurriculumStatus.APPROVED);
  }

  requestChanges(input: CurriculumTransitionInput) {
    return this.transition(input, CurriculumStatus.CHANGES_REQUESTED);
  }

  reopenDraft(input: CurriculumTransitionInput) {
    return this.transition(input, CurriculumStatus.DRAFT);
  }

  publish(input: CurriculumTransitionInput) {
    return this.transition(input, CurriculumStatus.PUBLISHED);
  }

  archive(input: CurriculumTransitionInput) {
    return this.transition(input, CurriculumStatus.ARCHIVED);
  }

  private async transition(
    input: CurriculumTransitionInput,
    nextStatus: CurriculumStatus,
  ): Promise<CurriculumTransitionResult> {
    if (
      typeof input.actorUserId !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input.actorUserId)
    ) {
      throw new BadRequestException('Invalid publication actor identifier');
    }

    const actorUserId = input.actorUserId.toLowerCase();

    const operationId = randomUUID();

    return this.transactions.execute(input.versionId, async (tx, version) => {
      assertCurriculumTransition(version.status, nextStatus);

      if (version.status === nextStatus) {
        throw new ConflictException('Curriculum status is unchanged');
      }

      if (
        nextStatus === CurriculumStatus.IN_REVIEW ||
        nextStatus === CurriculumStatus.APPROVED ||
        nextStatus === CurriculumStatus.PUBLISHED
      ) {
        await this.validation.validate(tx, version.id);
      }

      const data: Prisma.CurriculumVersionUpdateInput = {
        status: nextStatus,
      };

      let archivedVersionCount = 0;

      if (nextStatus === CurriculumStatus.APPROVED) {
        data.reviewedByUserId = actorUserId;
      }

      if (
        nextStatus === CurriculumStatus.DRAFT ||
        nextStatus === CurriculumStatus.CHANGES_REQUESTED
      ) {
        data.reviewedByUserId = null;
      }

      if (nextStatus === CurriculumStatus.PUBLISHED) {
        const publishedVersions = await tx.curriculumVersion.findMany({
          where: {
            curriculumId: version.curriculumId,
            status: CurriculumStatus.PUBLISHED,
            id: {
              not: version.id,
            },
          },
          select: {
            id: true,
          },
        });

        for (const previous of publishedVersions) {
          const archived = await tx.curriculumVersion.updateMany({
            where: {
              id: previous.id,
              status: CurriculumStatus.PUBLISHED,
            },
            data: {
              status: CurriculumStatus.ARCHIVED,
            },
          });

          if (archived.count !== 1) {
            throw new ConflictException('Published version changed concurrently');
          }

          await this.audit.recordSuperseded(tx, {
            curriculumId: version.curriculumId,
            curriculumVersionId: previous.id,
            replacementVersionId: version.id,
            actorUserId,
            operationId,
          });

          archivedVersionCount += 1;
        }

        const rows = await tx.$queryRaw<{ now: Date }[]>`
            SELECT clock_timestamp() AS now
          `;

        const now = rows[0]?.now;

        if (!now) {
          throw new Error('Database timestamp unavailable');
        }

        data.publishedAt = now;
        data.publishedByUserId = actorUserId;
      }

      const updated = await tx.curriculumVersion.update({
        where: {
          id: version.id,
        },
        data,
      });

      await this.audit.recordTransition(tx, {
        curriculumId: version.curriculumId,
        curriculumVersionId: version.id,
        actorUserId,
        operationId,
        previousStatus: version.status,
        resultingStatus: updated.status,
      });

      return {
        versionId: updated.id,
        previousStatus: version.status,
        status: updated.status,
        archivedVersionCount,
        publishedAt: updated.publishedAt,
      };
    });
  }
}
