import { BadRequestException, Inject, Injectable } from '@nestjs/common';

import { CurriculumStatus } from '../../../generated/prisma/enums.js';

import type { Prisma } from '../../../generated/prisma/client.js';

import { CurriculumTransactionService } from '../../curriculum-version/services/curriculum-transaction.service.js';

import { assertCurriculumTransition } from '../../curriculum-version/utils/curriculum-lifecycle.util.js';

import { PublicationValidationService } from './publication-validation.service.js';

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
  ) {}

  submitForReview(input: CurriculumTransitionInput): Promise<CurriculumTransitionResult> {
    return this.transition(input, CurriculumStatus.IN_REVIEW);
  }

  approve(input: CurriculumTransitionInput): Promise<CurriculumTransitionResult> {
    return this.transition(input, CurriculumStatus.APPROVED);
  }

  requestChanges(input: CurriculumTransitionInput): Promise<CurriculumTransitionResult> {
    return this.transition(input, CurriculumStatus.CHANGES_REQUESTED);
  }

  reopenDraft(input: CurriculumTransitionInput): Promise<CurriculumTransitionResult> {
    return this.transition(input, CurriculumStatus.DRAFT);
  }

  publish(input: CurriculumTransitionInput): Promise<CurriculumTransitionResult> {
    return this.transition(input, CurriculumStatus.PUBLISHED);
  }

  archive(input: CurriculumTransitionInput): Promise<CurriculumTransitionResult> {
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
      throw new BadRequestException('Invalid actor identifier');
    }

    return this.transactions.execute(input.versionId, async (tx, version) => {
      assertCurriculumTransition(version.status, nextStatus);

      const data: Prisma.CurriculumVersionUpdateInput = {
        status: nextStatus,
      };

      let archivedVersionCount = 0;

      if (
        nextStatus === CurriculumStatus.IN_REVIEW ||
        nextStatus === CurriculumStatus.APPROVED ||
        nextStatus === CurriculumStatus.PUBLISHED
      ) {
        await this.validation.validate(tx, version.id);
      }

      if (nextStatus === CurriculumStatus.APPROVED) {
        data.reviewedByUserId = input.actorUserId;
      }

      if (
        nextStatus === CurriculumStatus.DRAFT ||
        nextStatus === CurriculumStatus.CHANGES_REQUESTED
      ) {
        data.reviewedByUserId = null;
      }

      if (nextStatus === CurriculumStatus.PUBLISHED) {
        const archived = await tx.curriculumVersion.updateMany({
          where: {
            curriculumId: version.curriculumId,
            status: CurriculumStatus.PUBLISHED,
            id: {
              not: version.id,
            },
          },
          data: {
            status: CurriculumStatus.ARCHIVED,
          },
        });

        archivedVersionCount = archived.count;

        const [clock] = await tx.$queryRaw<{ now: Date }[]>`
            SELECT clock_timestamp() AS now
          `;

        if (!clock) {
          throw new Error('Database clock unavailable');
        }

        data.publishedAt = clock.now;
        data.publishedByUserId = input.actorUserId;
      }

      const updated = await tx.curriculumVersion.update({
        where: {
          id: version.id,
        },
        data,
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
