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

  it('persists a draft version with the authenticated creator', async () => {
    const fixture =
      await createAuthoringFixture(prisma);

    const stored =
      await prisma.curriculumVersion.findUniqueOrThrow({
        where: {
          id: fixture.version.id,
        },
      });

    expect(stored).toMatchObject({
      curriculumId: fixture.curriculum.id,
      version: 1,
      status: CurriculumStatus.DRAFT,
      createdByUserId: fixture.actorUserId,
      publishedAt: null,
      publishedByUserId: null,
    });
  });

  it('allocates successive version numbers', async () => {
    const fixture =
      await createAuthoringFixture(prisma);

    const second =
      await fixture.authoring.createVersion(
        fixture.curriculum.id,
        { title: 'Version 2' },
        fixture.actorUserId,
      );

    const third =
      await fixture.authoring.createVersion(
        fixture.curriculum.id,
        { title: 'Version 3' },
        fixture.actorUserId,
      );

    expect(second.version).toBe(2);

    expect(third.version).toBe(3);
  });

  it('allocates unique versions under concurrent requests', async () => {
    const fixture =
      await createAuthoringFixture(prisma);

    const results = await Promise.all(
      Array.from(
        { length: 4 },
        (_, index) =>
          fixture.authoring.createVersion(
            fixture.curriculum.id,
            {
              title: `Concurrent version ${index + 1}`,
            },
            fixture.actorUserId,
          ),
      ),
    );

    const numbers = results
      .map((result) => result.version)
      .sort((a, b) => a - b);

    expect(numbers).toEqual([2, 3, 4, 5]);

    expect(
      new Set(results.map((result) => result.id)).size,
    ).toBe(4);

    const stored =
      await prisma.curriculumVersion.findMany({
        where: {
          curriculumId: fixture.curriculum.id,
        },
        orderBy: {
          version: 'asc',
        },
      });

    expect(
      stored.map((version) => version.version),
    ).toEqual([1, 2, 3, 4, 5]);

    expect(
      stored.every(
        (version) =>
          version.status === CurriculumStatus.DRAFT,
      ),
    ).toBe(true);
  });

  it('rejects version creation for an unknown curriculum', async () => {
    const { authoring } =
      createAuthoringService(prisma);

    await expect(
      authoring.createVersion(
        randomUUID(),
        { title: 'Unknown Curriculum' },
        randomUUID(),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
