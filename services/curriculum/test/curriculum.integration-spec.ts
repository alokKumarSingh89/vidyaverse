import { repairSeededCourseRelationships } from './helpers/repair-seeded-course-relationships.js';

import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { PrismaClient, Prisma } from '../src/generated/prisma/client.js';

import {
  CurriculumStatus,
  CurriculumUnitType,
  LearningConceptType,
  LearningExperienceType,
  LearningPhase,
  LearningRenderer,
} from '../src/generated/prisma/enums.js';

import { createTestDatabase } from './helpers/test-database.js';

import { seedAcademicCatalog } from '../prisma/seed/academic-catalog.seed.js';

import { seedAcademicPrograms } from '../prisma/seed/academic-program.seed.js';

import { seedSubjects } from '../prisma/seed/subject.seed.js';

import { seedProgramCourses } from '../prisma/seed/program-course.seed.js';

import { seedCurriculum } from '../prisma/seed/curriculum.seed.js';

describe('Curriculum PostgreSQL integration', () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    prisma = createTestDatabase();

    await prisma.$connect();

    await seedAcademicCatalog(prisma);
    await seedAcademicPrograms(prisma);
    await seedSubjects(prisma);
    await repairSeededCourseRelationships(prisma);
    await seedProgramCourses(prisma);
    await seedCurriculum(prisma);
  }, 120000);

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  async function getVersion() {
    return prisma.curriculumVersion.findFirstOrThrow({
      where: {
        version: 1,

        curriculum: {
          code: 'CLASS_6_MATH_INTERACTIVE',

          programCourse: {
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
        },
      },
    });
  }

  async function getConcept() {
    const version = await getVersion();

    return prisma.learningConcept.findUniqueOrThrow({
      where: {
        curriculumVersionId_code: {
          curriculumVersionId: version.id,
          code: 'UNDERSTANDING_CUBE',
        },
      },
    });
  }

  async function getExperience() {
    const concept = await getConcept();

    return prisma.learningExperience.findUniqueOrThrow({
      where: {
        learningConceptId_code: {
          learningConceptId: concept.id,
          code: 'CUBE_EXPLORER_3D',
        },
      },
    });
  }

  async function withRollback(
    operation: (tx: Prisma.TransactionClient) => Promise<void>,
  ): Promise<void> {
    const rollback = new Error('TEST_ROLLBACK');

    try {
      await prisma.$transaction(async (tx) => {
        await operation(tx);

        throw rollback;
      });
    } catch (error) {
      if (error !== rollback) {
        throw error;
      }
    }
  }

  it('persists a draft curriculum version', async () => {
    const version = await getVersion();

    expect(version.version).toBe(1);

    expect(version.status).toBe(CurriculumStatus.DRAFT);

    expect(version.publishedAt).toBeNull();
  });

  it('persists a hierarchical curriculum', async () => {
    const version = await getVersion();

    const chapter = await prisma.curriculumUnit.findUniqueOrThrow({
      where: {
        curriculumVersionId_code: {
          curriculumVersionId: version.id,
          code: 'GEOMETRY',
        },
      },

      include: {
        childUnits: true,
      },
    });

    expect(chapter.parentUnitId).toBeNull();

    expect(chapter.childUnits).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'THREE_DIMENSIONAL_SHAPES',
        }),
      ]),
    );
  });

  it('persists interactive learning concepts', async () => {
    const concept = await getConcept();

    expect(concept.type).toBe(LearningConceptType.INTERACTIVE);
  });

  it('persists five learning objectives', async () => {
    const concept = await getConcept();

    const objectives = await prisma.learningObjective.findMany({
      where: {
        learningConceptId: concept.id,
      },
    });

    expect(objectives).toHaveLength(5);
  });

  it('persists the 3D renderer configuration', async () => {
    const experience = await getExperience();

    expect(experience.type).toBe(LearningExperienceType.INTERACTIVE_3D);

    expect(experience.renderer).toBe(LearningRenderer.THREE_JS);

    expect(experience.phase).toBe(LearningPhase.VISUALIZE);

    expect(experience.configuration).toMatchObject({
      schemaVersion: 1,

      capabilities: expect.arrayContaining([
        'ORBIT',
        'ROTATE',
        'ZOOM',
        'SELECT',
        'RESIZE',
        'MEASURE',
      ]),
    });
  });

  it('references objectives belonging to the concept', async () => {
    const concept = await getConcept();

    const experience = await getExperience();

    const objectives = await prisma.learningObjective.findMany({
      where: {
        learningConceptId: concept.id,
      },
      select: {
        id: true,
      },
    });

    expect(experience.configuration).toMatchObject({
      learningObjectiveIds: expect.arrayContaining(objectives.map((objective) => objective.id)),
    });
  });

  it('persists Hindi concept translations', async () => {
    const concept = await getConcept();

    const translation = await prisma.learningConceptTranslation.findUniqueOrThrow({
      where: {
        learningConceptId_locale: {
          learningConceptId: concept.id,
          locale: 'hi',
        },
      },
    });

    expect(translation.title).toBe('घन को समझें');
  });

  it('persists Hindi experience translations', async () => {
    const experience = await getExperience();

    const translation = await prisma.learningExperienceTranslation.findUniqueOrThrow({
      where: {
        learningExperienceId_locale: {
          learningExperienceId: experience.id,
          locale: 'hi',
        },
      },
    });

    expect(translation.title).toBe('इंटरैक्टिव घन');
  });

  it('rejects duplicate curriculum versions', async () => {
    const version = await getVersion();

    await expect(
      prisma.curriculumVersion.create({
        data: {
          curriculumId: version.curriculumId,
          version: version.version,
          title: 'Duplicate Version',
        },
      }),
    ).rejects.toMatchObject({
      code: 'P2002',
    });
  });

  it('rejects non-positive version numbers', async () => {
    const version = await getVersion();

    await expect(
      prisma.curriculumVersion.create({
        data: {
          curriculumId: version.curriculumId,
          version: 0,
          title: 'Invalid Version',
        },
      }),
    ).rejects.toThrow();
  });

  it('rejects self-parent curriculum units', async () => {
    const version = await getVersion();

    const id = randomUUID();

    await expect(
      prisma.curriculumUnit.create({
        data: {
          id,
          curriculumVersionId: version.id,
          parentUnitId: id,
          code: `TEST-${randomUUID()}`,
          title: 'Invalid Unit',
          type: CurriculumUnitType.TOPIC,
          sortOrder: 1,
        },
      }),
    ).rejects.toThrow();
  });

  it('rejects self-referencing prerequisites', async () => {
    const concept = await getConcept();

    await expect(
      prisma.learningConceptPrerequisite.create({
        data: {
          curriculumVersionId: concept.curriculumVersionId,

          learningConceptId: concept.id,

          prerequisiteConceptId: concept.id,
        },
      }),
    ).rejects.toThrow();
  });

  it('rejects non-object experience configurations', async () => {
    const concept = await getConcept();

    await expect(
      prisma.learningExperience.create({
        data: {
          learningConceptId: concept.id,
          code: `TEST-${randomUUID()}`,
          title: 'Invalid Experience',
          type: LearningExperienceType.INTERACTIVE_3D,
          phase: LearningPhase.VISUALIZE,
          renderer: LearningRenderer.THREE_JS,
          rendererVersion: '1.0.0',
          configuration: [],
          sortOrder: 1,
        },
      }),
    ).rejects.toThrow();
  });

  it('rejects publication without required metadata', async () => {
    const version = await getVersion();

    await expect(
      prisma.curriculumVersion.update({
        where: {
          id: version.id,
        },
        data: {
          status: CurriculumStatus.PUBLISHED,
        },
      }),
    ).rejects.toThrow();
  });

  it('supports independent draft versions', async () => {
    const version = await getVersion();

    await withRollback(async (tx) => {
      const draft = await tx.curriculumVersion.create({
        data: {
          curriculumId: version.curriculumId,
          version: 10001,
          title: 'Independent Draft',
        },
      });

      expect(draft.id).not.toBe(version.id);

      expect(draft.status).toBe(CurriculumStatus.DRAFT);
    });
  });

  it('rejects cross-version parent units', async () => {
    const version = await getVersion();

    const concept = await getConcept();

    await expect(
      withRollback(async (tx) => {
        const draft = await tx.curriculumVersion.create({
          data: {
            curriculumId: version.curriculumId,
            version: 10002,
            title: 'Test Draft',
          },
        });

        await tx.curriculumUnit.create({
          data: {
            curriculumVersionId: draft.id,
            parentUnitId: concept.curriculumUnitId,
            code: 'INVALID_PARENT',
            title: 'Invalid Parent',
            type: CurriculumUnitType.TOPIC,
            sortOrder: 1,
          },
        });
      }),
    ).rejects.toMatchObject({
      code: 'P2003',
    });
  });

  it('allows only one published version per curriculum', async () => {
    const version = await getVersion();

    await expect(
      withRollback(async (tx) => {
        for (const number of [10003, 10004]) {
          const draft = await tx.curriculumVersion.create({
            data: {
              curriculumId: version.curriculumId,
              version: number,
              title: `Test Version ${number}`,
            },
          });

          for (const status of [CurriculumStatus.IN_REVIEW, CurriculumStatus.APPROVED]) {
            await tx.curriculumVersion.update({
              where: { id: draft.id },
              data: { status },
            });
          }

          await tx.curriculumVersion.update({
            where: { id: draft.id },
            data: {
              status: CurriculumStatus.PUBLISHED,
              publishedAt: new Date(),
              publishedByUserId: randomUUID(),
            },
          });
        }
      }),
    ).rejects.toMatchObject({
      code: 'P2002',
    });
  });

  it('seeds curriculum data idempotently', async () => {
    async function counts() {
      return Promise.all([
        prisma.curriculum.count(),
        prisma.curriculumVersion.count(),
        prisma.curriculumUnit.count(),
        prisma.learningConcept.count(),
        prisma.learningObjective.count(),
        prisma.learningExperience.count(),
      ]);
    }

    const before = await counts();

    await seedCurriculum(prisma);

    expect(await counts()).toEqual(before);
  });
});
