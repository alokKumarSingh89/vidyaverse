import { createCurriculumCloningFixture } from './helpers/curriculum-cloning-test-fixture.js';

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
  createAuthoringConceptFixture,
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

  it('persists nested curriculum learning units', async () => {
    const fixture =
      await createAuthoringFixture(prisma);

    const chapter =
      await fixture.authoring.createUnit(
        fixture.version.id,
        {
          code: 'GEOMETRY',
          title: 'Geometry',
          type: CurriculumUnitType.CHAPTER,
          sortOrder: 1,
          estimatedMinutes: 90,
        },
      );

    const topic =
      await fixture.authoring.createUnit(
        fixture.version.id,
        {
          code: 'TRIANGLES',
          title: 'Triangles',
          type: CurriculumUnitType.TOPIC,
          parentUnitId: chapter.id,
          sortOrder: 1,
        },
      );

    const stored =
      await prisma.curriculumUnit.findUniqueOrThrow({
        where: {
          id: topic.id,
        },
      });

    expect(stored).toMatchObject({
      curriculumVersionId: fixture.version.id,
      parentUnitId: chapter.id,
      code: 'TRIANGLES',
      type: CurriculumUnitType.TOPIC,
    });
  });

  it('rejects parent units from another curriculum version', async () => {
    const first =
      await createAuthoringFixture(prisma);

    const second =
      await createAuthoringFixture(prisma);

    const parent =
      await first.authoring.createUnit(
        first.version.id,
        {
          code: 'GEOMETRY',
          title: 'Geometry',
          type: CurriculumUnitType.CHAPTER,
          sortOrder: 1,
        },
      );

    await expect(
      second.authoring.createUnit(
        second.version.id,
        {
          code: 'INVALID_TOPIC',
          title: 'Invalid Topic',
          type: CurriculumUnitType.TOPIC,
          parentUnitId: parent.id,
          sortOrder: 1,
        },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(
      await prisma.curriculumUnit.count({
        where: {
          curriculumVersionId: second.version.id,
        },
      }),
    ).toBe(0);
  });

  it('rejects duplicate unit codes in the same version', async () => {
    const fixture =
      await createAuthoringFixture(prisma);

    const input = {
      code: 'GEOMETRY',
      title: 'Geometry',
      type: CurriculumUnitType.CHAPTER,
      sortOrder: 1,
    };

    await fixture.authoring.createUnit(
      fixture.version.id,
      input,
    );

    await expect(
      fixture.authoring.createUnit(
        fixture.version.id,
        input,
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(
      await prisma.curriculumUnit.count({
        where: {
          curriculumVersionId: fixture.version.id,
          code: input.code,
        },
      }),
    ).toBe(1);
  });

  it('persists an interactive learning concept', async () => {
    const fixture =
      await createAuthoringFixture(prisma);

    const unit =
      await fixture.authoring.createUnit(
        fixture.version.id,
        {
          code: 'GEOMETRY',
          title: 'Geometry',
          type: CurriculumUnitType.CHAPTER,
          sortOrder: 1,
        },
      );

    const concept =
      await fixture.authoring.createConcept(
        fixture.version.id,
        {
          curriculumUnitId: unit.id,
          code: 'TRIANGLE_PROPERTIES',
          title: 'Properties of triangles',
          description:
            'Explore angles and sides of triangles',
          type: LearningConceptType.INTERACTIVE,
          sortOrder: 1,
          estimatedMinutes: 20,
        },
      );

    const stored =
      await prisma.learningConcept.findUniqueOrThrow({
        where: {
          id: concept.id,
        },
      });

    expect(stored).toMatchObject({
      curriculumVersionId: fixture.version.id,
      curriculumUnitId: unit.id,
      code: 'TRIANGLE_PROPERTIES',
      type: LearningConceptType.INTERACTIVE,
      estimatedMinutes: 20,
    });
  });

  it('rejects concepts assigned to unrelated learning units', async () => {
    const first =
      await createAuthoringFixture(prisma);

    const second =
      await createAuthoringFixture(prisma);

    const unit =
      await first.authoring.createUnit(
        first.version.id,
        {
          code: 'GEOMETRY',
          title: 'Geometry',
          type: CurriculumUnitType.CHAPTER,
          sortOrder: 1,
        },
      );

    await expect(
      second.authoring.createConcept(
        second.version.id,
        {
          curriculumUnitId: unit.id,
          code: 'INVALID_CONCEPT',
          title: 'Invalid Concept',
          type: LearningConceptType.INTERACTIVE,
          sortOrder: 1,
        },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(
      await prisma.learningConcept.count({
        where: {
          curriculumVersionId: second.version.id,
        },
      }),
    ).toBe(0);
  });

  it('rejects duplicate concept codes in a version', async () => {
    const fixture =
      await createAuthoringFixture(prisma);

    const unit =
      await fixture.authoring.createUnit(
        fixture.version.id,
        {
          code: 'GEOMETRY',
          title: 'Geometry',
          type: CurriculumUnitType.CHAPTER,
          sortOrder: 1,
        },
      );

    const input = {
      curriculumUnitId: unit.id,
      code: 'TRIANGLES',
      title: 'Triangles',
      type: LearningConceptType.INTERACTIVE,
      sortOrder: 1,
    };

    await fixture.authoring.createConcept(
      fixture.version.id,
      input,
    );

    await expect(
      fixture.authoring.createConcept(
        fixture.version.id,
        input,
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(
      await prisma.learningConcept.count({
        where: {
          curriculumVersionId: fixture.version.id,
          code: input.code,
        },
      }),
    ).toBe(1);
  });

  it('persists measurable learning objectives', async () => {
    const fixture =
      await createAuthoringConceptFixture(prisma);

    const objective =
      await fixture.authoring.createObjective(
        fixture.version.id,
        fixture.concept.id,
        {
          code: 'CALCULATE_ANGLE',
          title: 'Calculate a missing angle',
          type: LearningObjectiveType.APPLICATION,
          sortOrder: 1,
        },
      );

    const stored =
      await prisma.learningObjective.findUniqueOrThrow({
        where: {
          id: objective.id,
        },
      });

    expect(stored).toMatchObject({
      learningConceptId: fixture.concept.id,
      code: 'CALCULATE_ANGLE',
      type: LearningObjectiveType.APPLICATION,
      sortOrder: 1,
    });
  });

  it('rejects objectives assigned to unrelated concepts', async () => {
    const first =
      await createAuthoringConceptFixture(prisma);

    const second =
      await createAuthoringFixture(prisma);

    await expect(
      second.authoring.createObjective(
        second.version.id,
        first.concept.id,
        {
          code: 'INVALID_OBJECTIVE',
          title: 'Invalid Objective',
          type: LearningObjectiveType.APPLICATION,
          sortOrder: 1,
        },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(
      await prisma.learningObjective.count({
        where: {
          learningConceptId: first.concept.id,
        },
      }),
    ).toBe(0);
  });

  it('rejects duplicate objective codes for a concept', async () => {
    const fixture =
      await createAuthoringConceptFixture(prisma);

    const input = {
      code: 'CALCULATE_ANGLE',
      title: 'Calculate a missing angle',
      type: LearningObjectiveType.APPLICATION,
      sortOrder: 1,
    };

    await fixture.authoring.createObjective(
      fixture.version.id,
      fixture.concept.id,
      input,
    );

    await expect(
      fixture.authoring.createObjective(
        fixture.version.id,
        fixture.concept.id,
        input,
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(
      await prisma.learningObjective.count({
        where: {
          learningConceptId: fixture.concept.id,
          code: input.code,
        },
      }),
    ).toBe(1);
  });

  it.each([
    CurriculumStatus.IN_REVIEW,
    CurriculumStatus.APPROVED,
  ])('rejects unit authoring when status is %s', async (status) => {
    const fixture =
      await createAuthoringFixture(prisma);

    await prisma.curriculumVersion.update({
      where: {
        id: fixture.version.id,
      },
      data: {
        status: CurriculumStatus.IN_REVIEW,
      },
    });

    if (status === CurriculumStatus.APPROVED) {
      await prisma.curriculumVersion.update({
        where: {
          id: fixture.version.id,
        },
        data: {
          status: CurriculumStatus.APPROVED,
          reviewedByUserId: fixture.actorUserId,
        },
      });
    }

    await expect(
      fixture.authoring.createUnit(
        fixture.version.id,
        {
          code: 'BLOCKED_UNIT',
          title: 'Blocked Unit',
          type: CurriculumUnitType.CHAPTER,
          sortOrder: 1,
        },
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(
      await prisma.curriculumUnit.count({
        where: {
          curriculumVersionId: fixture.version.id,
        },
      }),
    ).toBe(0);
  });

  it('rejects authoring against a published version', async () => {
    const fixture =
      await prisma.$transaction(
        (tx) =>
          createCurriculumCloningFixture(tx),
        {
          timeout: 30000,
        },
      );

    const { authoring } =
      createAuthoringService(prisma);

    const before =
      await prisma.curriculumVersion.findUniqueOrThrow({
        where: {
          id: fixture.version.id,
        },
      });

    await expect(
      authoring.createUnit(
        fixture.version.id,
        {
          code: 'BLOCKED_UNIT',
          title: 'Blocked Unit',
          type: CurriculumUnitType.CHAPTER,
          sortOrder: 1,
        },
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    await expect(
      authoring.createConcept(
        fixture.version.id,
        {
          curriculumUnitId: fixture.chapter.id,
          code: 'BLOCKED_CONCEPT',
          title: 'Blocked Concept',
          type: LearningConceptType.INTERACTIVE,
          sortOrder: 1,
        },
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    await expect(
      authoring.createObjective(
        fixture.version.id,
        fixture.concept.id,
        {
          code: 'BLOCKED_OBJECTIVE',
          title: 'Blocked Objective',
          type: LearningObjectiveType.APPLICATION,
          sortOrder: 1,
        },
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    const after =
      await prisma.curriculumVersion.findUniqueOrThrow({
        where: {
          id: fixture.version.id,
        },
      });

    expect(after).toEqual(before);
  });

  it('rolls back draft content when a transaction fails', async () => {
    const fixture =
      await createAuthoringFixture(prisma);

    await expect(
      fixture.transactions.executeDraft(
        fixture.version.id,
        async (tx) => {
          await tx.curriculumUnit.create({
            data: {
              curriculumVersionId: fixture.version.id,
              code: 'ROLLBACK_TEST',
              title: 'Rollback Test',
              type: CurriculumUnitType.CHAPTER,
              sortOrder: 1,
            },
          });

          throw new ConflictException(
            'Simulated authoring failure',
          );
        },
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(
      await prisma.curriculumUnit.count({
        where: {
          curriculumVersionId: fixture.version.id,
          code: 'ROLLBACK_TEST',
        },
      }),
    ).toBe(0);
  });
});
