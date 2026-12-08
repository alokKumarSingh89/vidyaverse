import { randomUUID } from 'node:crypto';

import {
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
} from 'vitest';

import type { PrismaClient } from '../src/generated/prisma/client.js';

import {
  CatalogStatus,
  CurriculumStatus,
  CurriculumUnitType,
  LearningConceptType,
  LearningObjectiveType,
} from '../src/generated/prisma/enums.js';

import { createTestDatabase } from './helpers/test-database.js';

import {
  createAuthoringFixture,
  createAuthoringService,
  findAuthoringProgramCourse,
} from './helpers/curriculum-authoring-test-fixture.js';

describe('Curriculum authoring - PostgreSQL', () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    prisma = createTestDatabase();

    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  it('persists a curriculum for an existing academic course', async () => {
    const course =
      await findAuthoringProgramCourse(prisma);

    const { authoring } =
      createAuthoringService(prisma);

    const code =
      `AUTHORING_TEST_${randomUUID().toUpperCase()}`;

    const result =
      await authoring.createCurriculum({
        programCourseId: course.id,
        code,
        name: 'Visual Mathematics',
        description: 'Integration test curriculum',
      });

    const stored =
      await prisma.curriculum.findUniqueOrThrow({
        where: {
          id: result.id,
        },
      });

    expect(stored).toMatchObject({
      programCourseId: course.id,
      code,
      name: 'Visual Mathematics',
      description: 'Integration test curriculum',
      status: CatalogStatus.ACTIVE,
    });
  });

  it('rejects duplicate curriculum codes within a course', async () => {
    const course =
      await findAuthoringProgramCourse(prisma);

    const { authoring } =
      createAuthoringService(prisma);

    const input = {
      programCourseId: course.id,
      code:
        `AUTHORING_TEST_${randomUUID().toUpperCase()}`,
      name: 'Duplicate Curriculum Test',
    };

    await authoring.createCurriculum(input);

    await expect(
      authoring.createCurriculum(input),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(
      await prisma.curriculum.count({
        where: {
          programCourseId: course.id,
          code: input.code,
        },
      }),
    ).toBe(1);
  });

  it('rejects an unknown academic course', async () => {
    const { authoring } =
      createAuthoringService(prisma);

    await expect(
      authoring.createCurriculum({
        programCourseId: randomUUID(),
        code: 'UNKNOWN_COURSE',
        name: 'Unknown Course Curriculum',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
