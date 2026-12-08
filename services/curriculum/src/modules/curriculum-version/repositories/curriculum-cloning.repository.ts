import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { CurriculumStatus } from '../../../generated/prisma/enums.js';

import { validateExperienceConfiguration } from '../../learning-concept/utils/experience-configuration.util.js';

import { createCloneMapping, requireMappedId, mapNullableId } from '../utils/clone-mapping.util.js';

import { orderUnitsForCloning } from '../utils/clone-unit-order.util.js';

import { cloneExperienceConfiguration } from '../utils/clone-experience-configuration.util.js';

import { assertCurriculumCloneable, calculateNextVersion } from '../utils/clone-policy.util.js';

import type {
  CloneCurriculumVersionInput,
  CloneCurriculumVersionResult,
} from '../types/curriculum-cloning.types.js';

@Injectable()
export class CurriculumCloningRepository {
  async clone(
    tx: Prisma.TransactionClient,
    input: CloneCurriculumVersionInput,
  ): Promise<CloneCurriculumVersionResult> {
    const source = await tx.curriculumVersion.findUnique({
      where: {
        id: input.sourceVersionId,
      },
    });

    if (!source) {
      throw new NotFoundException('Source curriculum version not found');
    }

    assertCurriculumCloneable(source.status);

    const maximum = await tx.curriculumVersion.aggregate({
      where: {
        curriculumId: source.curriculumId,
      },
      _max: {
        version: true,
      },
    });

    const nextVersion = calculateNextVersion(maximum._max.version ?? source.version);

    const units = await tx.curriculumUnit.findMany({
      where: {
        curriculumVersionId: source.id,
      },
      include: {
        translations: true,
        concepts: {
          include: {
            translations: true,
            objectives: true,
            prerequisites: true,
            experiences: {
              include: {
                translations: true,
              },
            },
          },
        },
      },
    });

    const orderedUnits = orderUnitsForCloning(units);

    const concepts = units.flatMap((unit) => unit.concepts);

    const objectives = concepts.flatMap((concept) => concept.objectives);

    const experiences = concepts.flatMap((concept) => concept.experiences);

    const prerequisites = concepts.flatMap((concept) => concept.prerequisites);

    const mappings = {
      units: createCloneMapping(units.map((unit) => unit.id)),

      concepts: createCloneMapping(concepts.map((concept) => concept.id)),

      objectives: createCloneMapping(objectives.map((objective) => objective.id)),

      experiences: createCloneMapping(experiences.map((experience) => experience.id)),
    };

    const target = await tx.curriculumVersion.create({
      data: {
        curriculumId: source.curriculumId,
        version: nextVersion,
        title: input.title ?? source.title,
        description: source.description,
        defaultLocale: source.defaultLocale,
        status: CurriculumStatus.DRAFT,
        createdByUserId: input.actorUserId,
        changeSummary: input.changeSummary ?? `Cloned from version ${source.version}`,
        reviewedByUserId: null,
        publishedByUserId: null,
        publishedAt: null,
      },
    });

    let clonedTranslations = 0;

    for (const unit of orderedUnits) {
      const unitId = requireMappedId(mappings.units, unit.id);

      await tx.curriculumUnit.create({
        data: {
          id: unitId,
          curriculumVersionId: target.id,
          parentUnitId: mapNullableId(mappings.units, unit.parentUnitId),
          code: unit.code,
          title: unit.title,
          description: unit.description,
          type: unit.type,
          sortOrder: unit.sortOrder,
          estimatedMinutes: unit.estimatedMinutes,
        },
      });

      if (unit.translations.length > 0) {
        const result = await tx.curriculumUnitTranslation.createMany({
          data: unit.translations.map((translation) => ({
            curriculumUnitId: unitId,
            locale: translation.locale,
            title: translation.title,
            description: translation.description,
          })),
        });

        clonedTranslations += result.count;
      }
    }

    for (const concept of concepts) {
      const conceptId = requireMappedId(mappings.concepts, concept.id);

      await tx.learningConcept.create({
        data: {
          id: conceptId,
          curriculumVersionId: target.id,
          curriculumUnitId: requireMappedId(mappings.units, concept.curriculumUnitId),
          code: concept.code,
          title: concept.title,
          description: concept.description,
          type: concept.type,
          difficulty: concept.difficulty,
          sortOrder: concept.sortOrder,
          estimatedMinutes: concept.estimatedMinutes,
        },
      });

      if (concept.translations.length > 0) {
        const result = await tx.learningConceptTranslation.createMany({
          data: concept.translations.map((translation) => ({
            learningConceptId: conceptId,
            locale: translation.locale,
            title: translation.title,
            description: translation.description,
          })),
        });

        clonedTranslations += result.count;
      }
    }

    if (objectives.length > 0) {
      await tx.learningObjective.createMany({
        data: objectives.map((objective) => ({
          id: requireMappedId(mappings.objectives, objective.id),
          learningConceptId: requireMappedId(mappings.concepts, objective.learningConceptId),
          code: objective.code,
          title: objective.title,
          description: objective.description,
          type: objective.type,
          sortOrder: objective.sortOrder,
        })),
      });
    }

    const objectivesByConcept = new Map<string, Map<string, string>>();

    for (const objective of objectives) {
      const mapping =
        objectivesByConcept.get(objective.learningConceptId) ?? new Map<string, string>();

      mapping.set(objective.id, requireMappedId(mappings.objectives, objective.id));

      objectivesByConcept.set(objective.learningConceptId, mapping);
    }

    for (const experience of experiences) {
      const experienceId = requireMappedId(mappings.experiences, experience.id);

      const objectiveMapping =
        objectivesByConcept.get(experience.learningConceptId) ?? new Map<string, string>();

      if (experience.schemaVersion !== 1) {
        throw new ConflictException('Unsupported experience schema version');
      }

      const configuration = validateExperienceConfiguration(
        cloneExperienceConfiguration(
          experience.configuration,
          objectiveMapping,
          mappings.experiences,
        ),
        experience.renderer,
      );

      await tx.learningExperience.create({
        data: {
          id: experienceId,
          learningConceptId: requireMappedId(mappings.concepts, experience.learningConceptId),
          code: experience.code,
          title: experience.title,
          description: experience.description,
          type: experience.type,
          phase: experience.phase,
          renderer: experience.renderer,
          rendererVersion: experience.rendererVersion,
          schemaVersion: experience.schemaVersion,
          configuration,
          sortOrder: experience.sortOrder,
          estimatedMinutes: experience.estimatedMinutes,
        },
      });

      if (experience.translations.length > 0) {
        const result = await tx.learningExperienceTranslation.createMany({
          data: experience.translations.map((translation) => ({
            learningExperienceId: experienceId,
            locale: translation.locale,
            title: translation.title,
            description: translation.description,
          })),
        });

        clonedTranslations += result.count;
      }
    }

    if (prerequisites.length > 0) {
      await tx.learningConceptPrerequisite.createMany({
        data: prerequisites.map((prerequisite) => ({
          curriculumVersionId: target.id,

          learningConceptId: requireMappedId(mappings.concepts, prerequisite.learningConceptId),

          prerequisiteConceptId: requireMappedId(
            mappings.concepts,
            prerequisite.prerequisiteConceptId,
          ),
        })),
      });
    }

    return {
      sourceVersionId: source.id,
      versionId: target.id,
      version: target.version,
      clonedUnits: units.length,
      clonedConcepts: concepts.length,
      clonedObjectives: objectives.length,
      clonedExperiences: experiences.length,
      clonedPrerequisites: prerequisites.length,
      clonedTranslations,
    };
  }
}
