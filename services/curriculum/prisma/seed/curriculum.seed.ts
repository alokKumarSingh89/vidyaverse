import type { PrismaClient } from '../../src/generated/prisma/client.js';

import {
  CurriculumStatus,
  CurriculumUnitType,
  LearningConceptType,
  LearningDifficulty,
  LearningExperienceType,
  LearningObjectiveType,
  LearningPhase,
  LearningRenderer,
} from '../../src/generated/prisma/enums.js';

import { validateExperienceConfiguration } from '../../src/modules/learning-concept/utils/experience-configuration.util.js';

import { createCubeExperienceConfiguration } from './experiences/cube.experience.js';

export async function seedCurriculum(prisma: PrismaClient): Promise<void> {
  await prisma.$transaction(
    async (tx) => {
      const course = await tx.programCourse.findFirstOrThrow({
        where: {
          code: 'MATHEMATICS',

          academicTerm: {
            code: 'ANNUAL',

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

      const curriculum = await tx.curriculum.upsert({
        where: {
          programCourseId_code: {
            programCourseId: course.id,
            code: 'CLASS_6_MATH_INTERACTIVE',
          },
        },

        create: {
          programCourseId: course.id,

          code: 'CLASS_6_MATH_INTERACTIVE',

          name: 'Interactive Mathematics',

          description: 'Visual and interactive mathematics learning.',
        },

        update: {},
      });

      const version = await tx.curriculumVersion.upsert({
        where: {
          curriculumId_version: {
            curriculumId: curriculum.id,
            version: 1,
          },
        },

        create: {
          curriculumId: curriculum.id,

          version: 1,

          title: 'Interactive Mathematics V1',

          status: CurriculumStatus.DRAFT,

          defaultLocale: 'en',

          changeSummary: 'Initial interactive geometry curriculum.',
        },

        update: {},
      });

      if (version.status !== CurriculumStatus.DRAFT) {
        return;
      }

      const chapter = await tx.curriculumUnit.upsert({
        where: {
          curriculumVersionId_code: {
            curriculumVersionId: version.id,
            code: 'GEOMETRY',
          },
        },

        create: {
          curriculumVersionId: version.id,

          code: 'GEOMETRY',

          title: 'Geometry',

          type: CurriculumUnitType.CHAPTER,

          sortOrder: 1,

          estimatedMinutes: 60,
        },

        update: {},
      });

      const topic = await tx.curriculumUnit.upsert({
        where: {
          curriculumVersionId_code: {
            curriculumVersionId: version.id,
            code: 'THREE_DIMENSIONAL_SHAPES',
          },
        },

        create: {
          curriculumVersionId: version.id,

          parentUnitId: chapter.id,

          code: 'THREE_DIMENSIONAL_SHAPES',

          title: 'Three-dimensional Shapes',

          type: CurriculumUnitType.TOPIC,

          sortOrder: 1,

          estimatedMinutes: 30,
        },

        update: {},
      });

      const concept = await tx.learningConcept.upsert({
        where: {
          curriculumVersionId_code: {
            curriculumVersionId: version.id,
            code: 'UNDERSTANDING_CUBE',
          },
        },

        create: {
          curriculumVersionId: version.id,

          curriculumUnitId: topic.id,

          code: 'UNDERSTANDING_CUBE',

          title: 'Understanding a Cube',

          description: 'Explore the geometric properties of a cube.',

          type: LearningConceptType.INTERACTIVE,

          difficulty: LearningDifficulty.BEGINNER,

          sortOrder: 1,

          estimatedMinutes: 15,
        },

        update: {},
      });

      const objectiveDefinitions = [
        {
          code: 'IDENTIFY_FACES',

          title: 'Identify the six faces of a cube',

          type: LearningObjectiveType.KNOWLEDGE,

          sortOrder: 1,
        },
        {
          code: 'IDENTIFY_EDGES',

          title: 'Identify the twelve edges of a cube',

          type: LearningObjectiveType.UNDERSTANDING,

          sortOrder: 2,
        },
        {
          code: 'IDENTIFY_VERTICES',

          title: 'Identify the eight vertices of a cube',

          type: LearningObjectiveType.UNDERSTANDING,

          sortOrder: 3,
        },
        {
          code: 'CALCULATE_VOLUME',

          title: 'Calculate the volume of a cube',

          type: LearningObjectiveType.APPLICATION,

          sortOrder: 4,
        },
        {
          code: 'CALCULATE_SURFACE_AREA',

          title: 'Calculate the surface area of a cube',

          type: LearningObjectiveType.APPLICATION,

          sortOrder: 5,
        },
      ];

      const objectiveIds: string[] = [];

      for (const definition of objectiveDefinitions) {
        const objective = await tx.learningObjective.upsert({
          where: {
            learningConceptId_code: {
              learningConceptId: concept.id,
              code: definition.code,
            },
          },

          create: {
            learningConceptId: concept.id,
            ...definition,
          },

          update: {},
        });

        objectiveIds.push(objective.id);
      }

      const configuration = validateExperienceConfiguration(
        createCubeExperienceConfiguration(objectiveIds),
        LearningRenderer.THREE_JS,
      );

      const experience = await tx.learningExperience.upsert({
        where: {
          learningConceptId_code: {
            learningConceptId: concept.id,
            code: 'CUBE_EXPLORER_3D',
          },
        },

        create: {
          learningConceptId: concept.id,

          code: 'CUBE_EXPLORER_3D',

          title: 'Interactive Cube Explorer',

          description: 'Rotate, resize and explore a cube.',

          type: LearningExperienceType.INTERACTIVE_3D,

          phase: LearningPhase.VISUALIZE,

          renderer: LearningRenderer.THREE_JS,

          rendererVersion: '1.0.0',

          schemaVersion: 1,

          configuration,

          sortOrder: 1,

          estimatedMinutes: 10,
        },

        update: {},
      });

      await tx.curriculumUnitTranslation.upsert({
        where: {
          curriculumUnitId_locale: {
            curriculumUnitId: chapter.id,
            locale: 'hi',
          },
        },

        create: {
          curriculumUnitId: chapter.id,
          locale: 'hi',
          title: 'ज्यामिति',
        },

        update: {},
      });

      await tx.curriculumUnitTranslation.upsert({
        where: {
          curriculumUnitId_locale: {
            curriculumUnitId: topic.id,
            locale: 'hi',
          },
        },

        create: {
          curriculumUnitId: topic.id,
          locale: 'hi',
          title: 'त्रिविमीय आकृतियाँ',
        },

        update: {},
      });

      await tx.learningConceptTranslation.upsert({
        where: {
          learningConceptId_locale: {
            learningConceptId: concept.id,
            locale: 'hi',
          },
        },

        create: {
          learningConceptId: concept.id,
          locale: 'hi',
          title: 'घन को समझें',
          description: 'घन के ज्यामितीय गुणों को समझें।',
        },

        update: {},
      });

      await tx.learningExperienceTranslation.upsert({
        where: {
          learningExperienceId_locale: {
            learningExperienceId: experience.id,
            locale: 'hi',
          },
        },

        create: {
          learningExperienceId: experience.id,
          locale: 'hi',
          title: 'इंटरैक्टिव घन',
          description: 'घन को घुमाएँ, उसका आकार बदलें और उसके गुणों को समझें।',
        },

        update: {},
      });
    },
    {
      maxWait: 10000,
      timeout: 60000,
    },
  );
}
