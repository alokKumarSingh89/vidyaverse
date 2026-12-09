import { repairSeededCourseRelationships } from './helpers/repair-seeded-course-relationships.js';

import { seedAcademicCatalog } from '../prisma/seed/academic-catalog.seed.js';
import { seedAcademicPrograms } from '../prisma/seed/academic-program.seed.js';
import { seedSubjects } from '../prisma/seed/subject.seed.js';
import { seedProgramCourses } from '../prisma/seed/program-course.seed.js';
import { seedCurriculum } from '../prisma/seed/curriculum.seed.js';

import { randomUUID } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { Prisma, PrismaClient } from '../src/generated/prisma/client.js';

import { CurriculumStatus } from '../src/generated/prisma/enums.js';

import { createTestDatabase } from './helpers/test-database.js';

describe('Curriculum database immutability', () => {
  let prisma: PrismaClient;

  let versionId: string;
  let curriculumId: string;
  let conceptId: string;
  let unitId: string;
  let experienceId: string;

  beforeAll(async () => {
    prisma = createTestDatabase();

    await prisma.$connect();

    await seedAcademicCatalog(prisma);
    await seedAcademicPrograms(prisma);
    await seedSubjects(prisma);
    await repairSeededCourseRelationships(prisma);
    await seedProgramCourses(prisma);
    await seedCurriculum(prisma);

    const concept = await prisma.learningConcept.findFirstOrThrow({
      where: {
        code: 'UNDERSTANDING_CUBE',
        curriculumUnit: {
          curriculumVersion: {
            version: 1,
            status: CurriculumStatus.DRAFT,
            curriculum: {
              code: 'CLASS_6_MATH_INTERACTIVE',
            },
          },
        },
      },
      include: {
        curriculumUnit: {
          include: {
            curriculumVersion: true,
          },
        },
        experiences: true,
      },
    });

    const experience = concept.experiences.find((item) => item.code === 'CUBE_EXPLORER_3D');

    if (!experience) {
      throw new Error('Cube experience must be seeded first');
    }

    versionId = concept.curriculumVersionId;
    curriculumId = concept.curriculumUnit.curriculumVersion.curriculumId;
    conceptId = concept.id;
    unitId = concept.curriculumUnitId;
    experienceId = experience.id;
  }, 120000);

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  async function rollback(
    operation: (tx: Prisma.TransactionClient) => Promise<void>,
  ): Promise<void> {
    const marker = new Error('ROLLBACK_TEST');

    try {
      await prisma.$transaction(async (tx) => {
        await operation(tx);
        throw marker;
      });
    } catch (error) {
      if (error !== marker) {
        throw error;
      }
    }
  }

  async function submit(tx: Prisma.TransactionClient) {
    await tx.curriculumVersion.update({
      where: { id: versionId },
      data: {
        status: CurriculumStatus.IN_REVIEW,
      },
    });
  }

  async function publish(tx: Prisma.TransactionClient) {
    await submit(tx);

    await tx.curriculumVersion.update({
      where: { id: versionId },
      data: {
        status: CurriculumStatus.APPROVED,
        reviewedByUserId: randomUUID(),
      },
    });

    await tx.curriculumVersion.update({
      where: { id: versionId },
      data: {
        status: CurriculumStatus.PUBLISHED,
        publishedAt: new Date(),
        publishedByUserId: randomUUID(),
      },
    });
  }

  it('allows draft content updates', async () => {
    await rollback(async (tx) => {
      const result = await tx.learningConcept.update({
        where: { id: conceptId },
        data: {
          title: 'Updated Draft Concept',
        },
      });

      expect(result.title).toBe('Updated Draft Concept');
    });
  });

  it('rejects direct published version creation', async () => {
    await expect(
      rollback(async (tx) => {
        await tx.curriculumVersion.create({
          data: {
            curriculumId,
            version: 999999,
            title: 'Invalid Published Version',
            status: CurriculumStatus.PUBLISHED,
            publishedAt: new Date(),
            publishedByUserId: randomUUID(),
          },
        });
      }),
    ).rejects.toThrow();
  });

  it('rejects direct draft to published transition', async () => {
    await expect(
      rollback(async (tx) => {
        await tx.curriculumVersion.update({
          where: { id: versionId },
          data: {
            status: CurriculumStatus.PUBLISHED,
            publishedAt: new Date(),
            publishedByUserId: randomUUID(),
          },
        });
      }),
    ).rejects.toThrow();
  });

  it('protects units under review', async () => {
    await expect(
      rollback(async (tx) => {
        await submit(tx);

        await tx.curriculumUnit.update({
          where: { id: unitId },
          data: {
            title: 'Invalid Change',
          },
        });
      }),
    ).rejects.toThrow();
  });

  it('protects published concepts', async () => {
    await expect(
      rollback(async (tx) => {
        await publish(tx);

        await tx.learningConcept.update({
          where: { id: conceptId },
          data: {
            title: 'Invalid Change',
          },
        });
      }),
    ).rejects.toThrow();
  });

  it('protects published experiences', async () => {
    await expect(
      rollback(async (tx) => {
        await publish(tx);

        await tx.learningExperience.update({
          where: { id: experienceId },
          data: {
            configuration: {},
          },
        });
      }),
    ).rejects.toThrow();
  });

  it('protects published translations', async () => {
    await expect(
      rollback(async (tx) => {
        await publish(tx);

        await tx.learningConceptTranslation.updateMany({
          where: {
            learningConceptId: conceptId,
          },
          data: {
            title: 'Invalid Translation',
          },
        });
      }),
    ).rejects.toThrow();
  });

  it('rejects published version metadata changes', async () => {
    await expect(
      rollback(async (tx) => {
        await publish(tx);

        await tx.curriculumVersion.update({
          where: { id: versionId },
          data: {
            title: 'Invalid Title',
          },
        });
      }),
    ).rejects.toThrow();
  });

  it('rejects publication timestamp changes', async () => {
    await expect(
      rollback(async (tx) => {
        await publish(tx);

        await tx.curriculumVersion.update({
          where: { id: versionId },
          data: {
            publishedAt: new Date(0),
          },
        });
      }),
    ).rejects.toThrow();
  });

  it('rejects published experience deletion', async () => {
    await expect(
      rollback(async (tx) => {
        await publish(tx);

        await tx.learningExperience.delete({
          where: { id: experienceId },
        });
      }),
    ).rejects.toThrow();
  });

  it('allows editing after requested changes and reopening', async () => {
    await rollback(async (tx) => {
      await submit(tx);

      await tx.curriculumVersion.update({
        where: { id: versionId },
        data: {
          status: CurriculumStatus.CHANGES_REQUESTED,
        },
      });

      await tx.curriculumVersion.update({
        where: { id: versionId },
        data: {
          status: CurriculumStatus.DRAFT,
        },
      });

      const result = await tx.learningConcept.update({
        where: { id: conceptId },
        data: {
          title: 'Revised Concept',
        },
      });

      expect(result.title).toBe('Revised Concept');
    });
  });

  it('protects archived content', async () => {
    await expect(
      rollback(async (tx) => {
        await publish(tx);

        await tx.curriculumVersion.update({
          where: { id: versionId },
          data: {
            status: CurriculumStatus.ARCHIVED,
          },
        });

        await tx.learningConcept.update({
          where: { id: conceptId },
          data: {
            title: 'Invalid Archived Change',
          },
        });
      }),
    ).rejects.toThrow();
  });
});
