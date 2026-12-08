import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';

import { CurriculumTransactionService } from './curriculum-transaction.service.js';

import { assertAcyclicGraph } from '../../curriculum/utils/dependency-graph.util.js';

import { CURRICULUM_TRANSACTION_POLICY } from '../constants/curriculum-transaction.constants.js';

export interface AddConceptPrerequisiteInput {
  readonly versionId: string;
  readonly conceptId: string;
  readonly prerequisiteConceptId: string;
}

@Injectable()
export class ConceptPrerequisiteService {
  constructor(
    @Inject(CurriculumTransactionService)
    private readonly transactions: CurriculumTransactionService,
  ) {}

  async add(input: AddConceptPrerequisiteInput) {
    return this.transactions.executeDraft(input.versionId, async (tx) => {
      const concepts = await tx.learningConcept.findMany({
        where: {
          curriculumVersionId: input.versionId,
        },
        select: {
          id: true,
        },
        take: CURRICULUM_TRANSACTION_POLICY.maxConcepts + 1,
      });

      if (concepts.length > CURRICULUM_TRANSACTION_POLICY.maxConcepts) {
        throw new ConflictException('Learning concept limit exceeded');
      }

      const nodeIds = concepts.map((concept) => concept.id);

      const knownIds = new Set(nodeIds);

      if (!knownIds.has(input.conceptId) || !knownIds.has(input.prerequisiteConceptId)) {
        throw new NotFoundException('Learning concept not found');
      }

      const prerequisites = await tx.learningConceptPrerequisite.findMany({
        where: {
          curriculumVersionId: input.versionId,
        },
        select: {
          learningConceptId: true,
          prerequisiteConceptId: true,
        },
        take: 100001,
      });

      if (prerequisites.length >= 100000) {
        throw new ConflictException('Prerequisite limit exceeded');
      }

      assertAcyclicGraph(nodeIds, [
        ...prerequisites.map((prerequisite) => ({
          from: prerequisite.prerequisiteConceptId,
          to: prerequisite.learningConceptId,
        })),
        {
          from: input.prerequisiteConceptId,
          to: input.conceptId,
        },
      ]);

      return tx.learningConceptPrerequisite.upsert({
        where: {
          learningConceptId_prerequisiteConceptId: {
            learningConceptId: input.conceptId,
            prerequisiteConceptId: input.prerequisiteConceptId,
          },
        },

        create: {
          curriculumVersionId: input.versionId,
          learningConceptId: input.conceptId,
          prerequisiteConceptId: input.prerequisiteConceptId,
        },

        update: {},
      });
    });
  }
}
