import { ConflictException, Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { assertAcyclicGraph } from '../../curriculum/utils/dependency-graph.util.js';

import { validateExperienceConfiguration } from '../../learning-concept/utils/experience-configuration.util.js';

import { CURRICULUM_TRANSACTION_POLICY } from '../../curriculum-version/constants/curriculum-transaction.constants.js';

import {
  assertValidAccessibilityReferences,
  type ExperienceAccessibilityReference,
} from './publication-accessibility.util.js';

import { validateAlternativeExperienceReferences } from './alternative-experience-validation.util.js';

@Injectable()
export class PublicationValidationService {
  async validate(tx: Prisma.TransactionClient, versionId: string): Promise<void> {
    const units = await tx.curriculumUnit.findMany({
      where: {
        curriculumVersionId: versionId,
      },
      select: {
        id: true,
        parentUnitId: true,
      },
      take: CURRICULUM_TRANSACTION_POLICY.maxUnits + 1,
    });

    if (units.length === 0 || units.length > CURRICULUM_TRANSACTION_POLICY.maxUnits) {
      throw new ConflictException('Invalid curriculum unit count');
    }

    assertAcyclicGraph(
      units.map((unit) => unit.id),
      units.flatMap((unit) =>
        unit.parentUnitId
          ? [
              {
                from: unit.parentUnitId,
                to: unit.id,
              },
            ]
          : [],
      ),
    );

    const concepts = await tx.learningConcept.findMany({
      where: {
        curriculumVersionId: versionId,
      },
      select: {
        id: true,
        objectives: {
          select: {
            id: true,
          },
        },
      },
      take: CURRICULUM_TRANSACTION_POLICY.maxConcepts + 1,
    });

    if (concepts.length === 0 || concepts.length > CURRICULUM_TRANSACTION_POLICY.maxConcepts) {
      throw new ConflictException('Invalid learning concept count');
    }

    const prerequisites = await tx.learningConceptPrerequisite.findMany({
      where: {
        curriculumVersionId: versionId,
      },
      select: {
        learningConceptId: true,
        prerequisiteConceptId: true,
      },
      take: 100001,
    });

    if (prerequisites.length > 100000) {
      throw new ConflictException('Too many concept prerequisites');
    }

    assertAcyclicGraph(
      concepts.map((concept) => concept.id),
      prerequisites.map((prerequisite) => ({
        from: prerequisite.prerequisiteConceptId,
        to: prerequisite.learningConceptId,
      })),
    );

    const objectivesByConcept = new Map<string, Set<string>>();

    for (const concept of concepts) {
      if (concept.objectives.length === 0) {
        throw new ConflictException('Every concept requires a learning objective');
      }

      objectivesByConcept.set(
        concept.id,
        new Set(concept.objectives.map((objective) => objective.id)),
      );
    }

    const experiences = await tx.learningExperience.findMany({
      where: {
        learningConcept: {
          curriculumVersionId: versionId,
        },
      },
      select: {
        id: true,
        learningConceptId: true,
        renderer: true,
        schemaVersion: true,
        configuration: true,
      },
      take: CURRICULUM_TRANSACTION_POLICY.maxExperiences + 1,
    });

    if (
      experiences.length === 0 ||
      experiences.length > CURRICULUM_TRANSACTION_POLICY.maxExperiences
    ) {
      throw new ConflictException('Invalid learning experience count');
    }

    const accessibilityReferences: ExperienceAccessibilityReference[] = [];

    validateAlternativeExperienceReferences(experiences);

    for (const experience of experiences) {
      const configuration = validateExperienceConfiguration(
        experience.configuration,
        experience.renderer,
      );

      if (configuration.schemaVersion !== experience.schemaVersion) {
        throw new ConflictException('Experience schema version mismatch');
      }

      const accessibility = configuration.accessibility;

      if (
        accessibility === null ||
        typeof accessibility !== 'object' ||
        Array.isArray(accessibility)
      ) {
        throw new ConflictException('Invalid accessibility configuration');
      }

      const alternativeId = (accessibility as Record<string, unknown>).alternativeExperienceId;

      if (alternativeId !== undefined && typeof alternativeId !== 'string') {
        throw new ConflictException('Invalid alternative experience identifier');
      }

      accessibilityReferences.push({
        id: experience.id,
        ...(typeof alternativeId === 'string' ? { alternativeExperienceId: alternativeId } : {}),
      });

      const objectiveIds = configuration.learningObjectiveIds;

      const ownedObjectives = objectivesByConcept.get(experience.learningConceptId);

      if (
        !Array.isArray(objectiveIds) ||
        !ownedObjectives ||
        objectiveIds.some((id) => typeof id !== 'string' || !ownedObjectives.has(id))
      ) {
        throw new ConflictException('Experience references an unrelated learning objective');
      }
    }

    assertValidAccessibilityReferences(accessibilityReferences);
  }
}
