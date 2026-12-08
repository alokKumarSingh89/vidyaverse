import { randomUUID } from 'node:crypto';

import type { Prisma } from '../../src/generated/prisma/client.js';

import {
  CurriculumStatus,
  CurriculumUnitType,
  LearningConceptType,
  LearningObjectiveType,
  LearningExperienceType,
  LearningPhase,
  LearningRenderer,
} from '../../src/generated/prisma/enums.js';

import { createCubeExperienceConfiguration } from '../../prisma/seed/experiences/cube.experience.js';

import { validateExperienceConfiguration } from '../../src/modules/learning-concept/utils/experience-configuration.util.js';

export async function createCurriculumCloningFixture(tx: Prisma.TransactionClient) {
  const actorUserId = randomUUID();

  const course = await tx.programCourse.findFirstOrThrow({
    where: {
      code: 'MATHEMATICS',
      academicTerm: {
        academicLevel: {
          code: 'CLASS_6',
          academicProgram: {
            code: 'MIDDLE_SCHOOL',
            academicAuthority: {
              code: 'CBSE',
              educationSystem: {
                code: 'IN',
              },
            },
          },
        },
      },
    },
  });

  const curriculum = await tx.curriculum.create({
    data: {
      programCourseId: course.id,
      code: `CLONE_TEST_${randomUUID()}`,
      name: 'Interactive Geometry Test',
    },
  });

  const version = await tx.curriculumVersion.create({
    data: {
      curriculumId: curriculum.id,
      version: 1,
      title: 'Geometry V1',
      defaultLocale: 'en',
      status: CurriculumStatus.DRAFT,
      createdByUserId: actorUserId,
    },
  });

  const chapter = await tx.curriculumUnit.create({
    data: {
      curriculumVersionId: version.id,
      code: 'GEOMETRY',
      title: 'Geometry',
      type: CurriculumUnitType.CHAPTER,
      sortOrder: 1,
    },
  });

  const topic = await tx.curriculumUnit.create({
    data: {
      curriculumVersionId: version.id,
      parentUnitId: chapter.id,
      code: 'SOLIDS',
      title: 'Three-dimensional Shapes',
      type: CurriculumUnitType.TOPIC,
      sortOrder: 1,
    },
  });

  const foundation = await tx.learningConcept.create({
    data: {
      curriculumVersionId: version.id,
      curriculumUnitId: chapter.id,
      code: 'BASIC_SHAPES',
      title: 'Basic Shapes',
      type: LearningConceptType.VISUAL,
      sortOrder: 1,
    },
  });

  const concept = await tx.learningConcept.create({
    data: {
      curriculumVersionId: version.id,
      curriculumUnitId: topic.id,
      code: 'CUBE',
      title: 'Understanding a Cube',
      type: LearningConceptType.INTERACTIVE,
      sortOrder: 1,
    },
  });

  await tx.learningObjective.create({
    data: {
      learningConceptId: foundation.id,
      code: 'IDENTIFY_BASIC_SHAPES',
      title: 'Identify basic geometric shapes',
      type: LearningObjectiveType.UNDERSTANDING,
      sortOrder: 1,
    },
  });

  const objective = await tx.learningObjective.create({
    data: {
      learningConceptId: concept.id,
      code: 'IDENTIFY_FACES',
      title: 'Identify cube faces',
      type: LearningObjectiveType.UNDERSTANDING,
      sortOrder: 1,
    },
  });

  const configuration = createCubeExperienceConfiguration([objective.id]);

  const alternative = await tx.learningExperience.create({
    data: {
      learningConceptId: concept.id,
      code: 'CUBE_ALTERNATIVE',
      title: 'Accessible Cube Explorer',
      type: LearningExperienceType.INTERACTIVE_3D,
      phase: LearningPhase.VISUALIZE,
      renderer: LearningRenderer.THREE_JS,
      rendererVersion: '1.0.0',
      schemaVersion: 1,
      configuration: validateExperienceConfiguration(configuration, LearningRenderer.THREE_JS),
      sortOrder: 2,
    },
  });

  const experience = await tx.learningExperience.create({
    data: {
      learningConceptId: concept.id,
      code: 'CUBE_EXPLORER',
      title: 'Interactive Cube Explorer',
      type: LearningExperienceType.INTERACTIVE_3D,
      phase: LearningPhase.VISUALIZE,
      renderer: LearningRenderer.THREE_JS,
      rendererVersion: '1.0.0',
      schemaVersion: 1,
      configuration: validateExperienceConfiguration(
        {
          ...configuration,
          accessibility: {
            ...configuration.accessibility,
            alternativeExperienceId: alternative.id,
          },
        },
        LearningRenderer.THREE_JS,
      ),
      sortOrder: 1,
    },
  });

  await tx.learningConceptPrerequisite.create({
    data: {
      curriculumVersionId: version.id,
      learningConceptId: concept.id,
      prerequisiteConceptId: foundation.id,
    },
  });

  await tx.curriculumUnitTranslation.create({
    data: {
      curriculumUnitId: chapter.id,
      locale: 'hi',
      title: 'ज्यामिति',
    },
  });

  await tx.learningConceptTranslation.create({
    data: {
      learningConceptId: concept.id,
      locale: 'hi',
      title: 'घन को समझें',
    },
  });

  await tx.learningExperienceTranslation.create({
    data: {
      learningExperienceId: experience.id,
      locale: 'hi',
      title: 'इंटरैक्टिव घन',
    },
  });

  await tx.curriculumVersion.update({
    where: { id: version.id },
    data: {
      status: CurriculumStatus.IN_REVIEW,
    },
  });

  await tx.curriculumVersion.update({
    where: { id: version.id },
    data: {
      status: CurriculumStatus.APPROVED,
      reviewedByUserId: actorUserId,
    },
  });

  await tx.curriculumVersion.update({
    where: { id: version.id },
    data: {
      status: CurriculumStatus.PUBLISHED,
      publishedAt: new Date(),
      publishedByUserId: actorUserId,
    },
  });

  return {
    actorUserId,
    curriculum,
    version,
    chapter,
    topic,
    foundation,
    concept,
    objective,
    experience,
    alternative,
    configuration,
  };
}
