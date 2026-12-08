import {
  CurriculumUnitType,
  LearningConceptType,
} from '../../src/generated/prisma/enums.js';

import { randomUUID } from 'node:crypto';

import type { PrismaClient } from '../../src/generated/prisma/client.js';

import type { PrismaService } from '../../src/modules/database/prisma.service.js';

import { CurriculumLockRepository } from '../../src/modules/curriculum-version/repositories/curriculum-lock.repository.js';

import { CurriculumTransactionService } from '../../src/modules/curriculum-version/services/curriculum-transaction.service.js';

import { CurriculumAuthoringService } from '../../src/modules/curriculum-version/services/curriculum-authoring.service.js';

export function createAuthoringService(prisma: PrismaClient) {
  const database = prisma as unknown as PrismaService;

  const locks = new CurriculumLockRepository();

  const transactions = new CurriculumTransactionService(database, locks);

  const authoring = new CurriculumAuthoringService(database, locks, transactions);

  return {
    authoring,
    transactions,
    locks,
  };
}

export async function findAuthoringProgramCourse(prisma: PrismaClient) {
  return prisma.programCourse.findFirstOrThrow({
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
}

export async function createAuthoringFixture(prisma: PrismaClient) {
  const course = await findAuthoringProgramCourse(prisma);

  const actorUserId = randomUUID();

  const { authoring, transactions, locks } = createAuthoringService(prisma);

  const curriculum = await authoring.createCurriculum({
    programCourseId: course.id,
    code: `AUTHORING_TEST_${randomUUID().toUpperCase()}`,
    name: 'Authoring Integration Mathematics',
  });

  const version = await authoring.createVersion(
    curriculum.id,
    {
      title: 'Mathematics Version 1',
      defaultLocale: 'en',
    },
    actorUserId,
  );

  return {
    course,
    curriculum,
    version,
    actorUserId,
    authoring,
    transactions,
    locks,
  };
}


export async function createAuthoringConceptFixture(
  prisma: PrismaClient,
) {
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
        code: 'TRIANGLES',
        title: 'Properties of triangles',
        type: LearningConceptType.INTERACTIVE,
        sortOrder: 1,
      },
    );

  return {
    ...fixture,
    unit,
    concept,
  };
}
