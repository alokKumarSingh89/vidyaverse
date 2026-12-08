import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';

import { CurriculumTransactionService } from './curriculum-transaction.service.js';

import { assertAcyclicGraph } from '../../curriculum/utils/dependency-graph.util.js';

import { CURRICULUM_TRANSACTION_POLICY } from '../constants/curriculum-transaction.constants.js';

export interface MoveCurriculumUnitInput {
  readonly versionId: string;
  readonly unitId: string;
  readonly parentUnitId: string | null;
}

@Injectable()
export class CurriculumHierarchyService {
  constructor(
    @Inject(CurriculumTransactionService)
    private readonly transactions: CurriculumTransactionService,
  ) {}

  async moveUnit(input: MoveCurriculumUnitInput) {
    return this.transactions.executeDraft(input.versionId, async (tx) => {
      const units = await tx.curriculumUnit.findMany({
        where: {
          curriculumVersionId: input.versionId,
        },
        select: {
          id: true,
          parentUnitId: true,
        },
        take: CURRICULUM_TRANSACTION_POLICY.maxUnits + 1,
      });

      if (units.length > CURRICULUM_TRANSACTION_POLICY.maxUnits) {
        throw new ConflictException('Curriculum unit limit exceeded');
      }

      const nodeIds = units.map((unit) => unit.id);

      const knownIds = new Set(nodeIds);

      if (!knownIds.has(input.unitId)) {
        throw new NotFoundException('Curriculum unit not found');
      }

      if (input.parentUnitId !== null && !knownIds.has(input.parentUnitId)) {
        throw new NotFoundException('Parent curriculum unit not found');
      }

      const edges = units.flatMap((unit) => {
        const parentId = unit.id === input.unitId ? input.parentUnitId : unit.parentUnitId;

        return parentId
          ? [
              {
                from: parentId,
                to: unit.id,
              },
            ]
          : [];
      });

      assertAcyclicGraph(nodeIds, edges);

      return tx.curriculumUnit.update({
        where: {
          id_curriculumVersionId: {
            id: input.unitId,
            curriculumVersionId: input.versionId,
          },
        },
        data: {
          parentUnitId: input.parentUnitId,
        },
      });
    });
  }
}
