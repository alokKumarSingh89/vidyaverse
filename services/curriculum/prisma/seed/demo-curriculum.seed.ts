import type { PrismaClient } from '../../src/generated/prisma/client.js';

import {
  CurriculumStatus,
  CurriculumUnitType,
  LearningConceptType,
  LearningDifficulty,
  LearningObjectiveType,
} from '../../src/generated/prisma/enums.js';

import { DEMO_CURRICULUM_TOPICS, DEMO_CURRICULUM_VARIANTS } from './demo-curriculum.catalog.js';

function humanize(code: string): string {
  return code
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export async function seedDemoCurricula(prisma: PrismaClient): Promise<void> {
  const courses = await prisma.programCourse.findMany({
    include: {
      academicTerm: {
        include: {
          academicLevel: {
            include: {
              academicProgram: true,
            },
          },
        },
      },
    },
    orderBy: {
      id: 'asc',
    },
  });

  let processed = 0;

  for (const course of courses) {
    const topics = DEMO_CURRICULUM_TOPICS[course.code];

    if (!topics) {
      continue;
    }

    const level = course.academicTerm.academicLevel;

    const program = level.academicProgram;

    const subjectTitle = humanize(course.code);

    const levelTitle = humanize(level.code);

    for (const variant of DEMO_CURRICULUM_VARIANTS) {
      await prisma.$transaction(
        async (tx) => {
          const curriculumCode = `DEMO_${variant.code}`;

          const curriculum = await tx.curriculum.upsert({
            where: {
              programCourseId_code: {
                programCourseId: course.id,
                code: curriculumCode,
              },
            },

            create: {
              programCourseId: course.id,

              code: curriculumCode,

              name: `${levelTitle} ${subjectTitle} - ${variant.title}`,

              description:
                `[DEMO] ${variant.description} ` +
                `Program: ${humanize(program.code)}. ` +
                'Illustrative development content, not an official syllabus.',
            },

            update: {},
          });

          for (const versionNumber of [1, 2]) {
            const version = await tx.curriculumVersion.upsert({
              where: {
                curriculumId_version: {
                  curriculumId: curriculum.id,
                  version: versionNumber,
                },
              },

              create: {
                curriculumId: curriculum.id,

                version: versionNumber,

                title: `${curriculum.name} V${versionNumber}`,

                status: CurriculumStatus.DRAFT,

                defaultLocale: 'en',

                changeSummary:
                  versionNumber === 1
                    ? 'Initial demonstration content.'
                    : 'Second demonstration version for explorer testing.',
              },

              update: {},
            });

            if (version.status !== CurriculumStatus.DRAFT) {
              continue;
            }

            for (const [topicIndex, definition] of topics.entries()) {
              const chapterCode = `CHAPTER_${topicIndex + 1}`;

              const chapter = await tx.curriculumUnit.upsert({
                where: {
                  curriculumVersionId_code: {
                    curriculumVersionId: version.id,
                    code: chapterCode,
                  },
                },

                create: {
                  curriculumVersionId: version.id,

                  code: chapterCode,

                  title: definition.title,

                  type: CurriculumUnitType.CHAPTER,

                  sortOrder: topicIndex + 1,

                  estimatedMinutes: 90,
                },

                update: {},
              });

              const topicCode = `${chapterCode}_TOPIC_1`;

              const topic = await tx.curriculumUnit.upsert({
                where: {
                  curriculumVersionId_code: {
                    curriculumVersionId: version.id,
                    code: topicCode,
                  },
                },

                create: {
                  curriculumVersionId: version.id,

                  parentUnitId: chapter.id,

                  code: topicCode,

                  title: `${definition.title} Essentials`,

                  type: CurriculumUnitType.TOPIC,

                  sortOrder: 1,

                  estimatedMinutes: 60,
                },

                update: {},
              });

              for (const [conceptIndex, conceptTitle] of definition.concepts.entries()) {
                const conceptCode = `${topicCode}_CONCEPT_${conceptIndex + 1}`;

                const concept = await tx.learningConcept.upsert({
                  where: {
                    curriculumVersionId_code: {
                      curriculumVersionId: version.id,
                      code: conceptCode,
                    },
                  },

                  create: {
                    curriculumVersionId: version.id,

                    curriculumUnitId: topic.id,

                    code: conceptCode,

                    title: conceptTitle,

                    description:
                      `Explore ${conceptTitle.toLowerCase()} ` +
                      'through explanations, examples and guided practice.',

                    type: LearningConceptType.INTERACTIVE,

                    difficulty: LearningDifficulty.BEGINNER,

                    sortOrder: conceptIndex + 1,

                    estimatedMinutes: 20,
                  },

                  update: {},
                });

                const objectives = [
                  {
                    code: 'UNDERSTAND',

                    title: `Explain ${conceptTitle.toLowerCase()}`,

                    type: LearningObjectiveType.UNDERSTANDING,

                    sortOrder: 1,
                  },
                  {
                    code: 'APPLY',

                    title: `Apply knowledge of ${conceptTitle.toLowerCase()}`,

                    type: LearningObjectiveType.APPLICATION,

                    sortOrder: 2,
                  },
                ];

                for (const objective of objectives) {
                  await tx.learningObjective.upsert({
                    where: {
                      learningConceptId_code: {
                        learningConceptId: concept.id,
                        code: objective.code,
                      },
                    },

                    create: {
                      learningConceptId: concept.id,

                      ...objective,
                    },

                    update: {},
                  });
                }
              }
            }
          }
        },
        {
          maxWait: 10000,
          timeout: 60000,
        },
      );

      processed += 1;

      console.log(
        `Demo curriculum processed: ${levelTitle} ` + `${subjectTitle} - ${variant.title}`,
      );
    }
  }

  console.log(`Demo curriculum seeding completed: ${processed} curricula processed.`);
}
