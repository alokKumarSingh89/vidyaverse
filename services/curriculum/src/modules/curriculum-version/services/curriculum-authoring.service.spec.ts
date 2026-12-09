import { ConflictException, NotFoundException } from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  CatalogStatus,
  CurriculumStatus,
  CurriculumUnitType,
  LearningConceptType,
  LearningObjectiveType,
} from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import type { CurriculumLockRepository } from '../repositories/curriculum-lock.repository.js';

import type { CurriculumTransactionService } from './curriculum-transaction.service.js';

import { CurriculumAuthoringService } from './curriculum-authoring.service.js';

const curriculumId = '11111111-1111-4111-8111-111111111111';

const versionId = '22222222-2222-4222-8222-222222222222';

const unitId = '33333333-3333-4333-8333-333333333333';

const conceptId = '44444444-4444-4444-8444-444444444444';

const actorId = '55555555-5555-4555-8555-555555555555';

const content = {
  code: 'GEOMETRY',
  title: 'Geometry',
  sortOrder: 1,
};

describe('CurriculumAuthoringService', () => {
  const tx = {
    $executeRaw: vi.fn(),

    academicTerm: {
      findUnique: vi.fn(),
    },

    subject: {
      findUnique: vi.fn(),
    },

    academicSpecialization: {
      findUnique: vi.fn(),
    },

    programCourse: {
      findUnique: vi.fn(),
    },

    curriculum: {
      create: vi.fn(),
      findUniqueOrThrow: vi.fn(),
    },

    curriculumVersion: {
      aggregate: vi.fn(),
      create: vi.fn(),
    },

    curriculumUnit: {
      count: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
    },

    learningConcept: {
      findFirst: vi.fn(),
      create: vi.fn(),
    },

    learningObjective: {
      create: vi.fn(),
    },
  };

  const prisma = {
    $transaction: vi.fn(),
  };

  const locks = {
    lockCurriculum: vi.fn(),
  };

  const transactions = {
    executeDraft: vi.fn(),
  };

  let service: CurriculumAuthoringService;

  beforeEach(() => {
    vi.resetAllMocks();

    prisma.$transaction.mockImplementation((operation: (client: typeof tx) => unknown) =>
      operation(tx),
    );

    transactions.executeDraft.mockImplementation(
      (_versionId: string, operation: (client: typeof tx) => unknown) => operation(tx),
    );

    tx.$executeRaw.mockResolvedValue(0);

    tx.programCourse.findUnique.mockResolvedValue({
      id: curriculumId,
      code: 'MATH101',
      academicProgramId: 'program-1',
      academicTermId: 'term-1',
      subjectId: 'subject-1',
      academicSpecializationId: null,
      requirementType: 'CORE',
      credits: null,
      theoryHours: 45,
      practicalHours: 15,
      sortOrder: 1,
      status: CatalogStatus.ACTIVE,
    });

    tx.academicTerm.findUnique.mockResolvedValue({
      academicProgramId: 'program-1',
      status: CatalogStatus.ACTIVE,
      academicLevel: {
        status: CatalogStatus.ACTIVE,
        academicProgram: {
          id: 'program-1',
          academicAuthorityId: 'authority-1',
          status: CatalogStatus.ACTIVE,
          educationStage: {
            status: CatalogStatus.ACTIVE,
          },
          academicAuthority: {
            status: CatalogStatus.ACTIVE,
            educationSystem: {
              status: CatalogStatus.ACTIVE,
            },
          },
        },
      },
    });

    tx.subject.findUnique.mockResolvedValue({
      academicAuthorityId: 'authority-1',
      status: CatalogStatus.ACTIVE,
    });

    tx.academicSpecialization.findUnique.mockResolvedValue({
      academicProgramId: 'program-1',
      status: CatalogStatus.ACTIVE,
    });

    tx.curriculum.findUniqueOrThrow.mockResolvedValue({
      status: CatalogStatus.ACTIVE,
    });

    tx.curriculumVersion.aggregate.mockResolvedValue({
      _max: {
        version: null,
      },
    });

    tx.curriculumUnit.count.mockResolvedValue(0);

    tx.curriculumUnit.findFirst.mockResolvedValue({
      id: unitId,
    });

    tx.learningConcept.findFirst.mockResolvedValue({
      id: conceptId,
    });

    service = new CurriculumAuthoringService(
      prisma as unknown as PrismaService,
      locks as unknown as CurriculumLockRepository,
      transactions as unknown as CurriculumTransactionService,
    );
  });

  it('creates a curriculum for an active course', async () => {
    await service.createCurriculum({
      programCourseId: curriculumId,
      code: 'MATH',
      name: 'Mathematics',
    });

    expect(tx.curriculum.create).toHaveBeenCalledWith({
      data: {
        programCourseId: curriculumId,
        code: 'MATH',
        name: 'Mathematics',
        status: CatalogStatus.ACTIVE,
      },
    });
  });

  it('rejects missing program courses', async () => {
    tx.programCourse.findUnique.mockResolvedValue(null);

    await expect(
      service.createCurriculum({
        programCourseId: curriculumId,
        code: 'MATH',
        name: 'Mathematics',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(tx.curriculum.create).not.toHaveBeenCalled();
  });

  it('rejects inactive program courses', async () => {
    tx.programCourse.findUnique.mockResolvedValue({
      status: CatalogStatus.INACTIVE,
    });

    await expect(
      service.createCurriculum({
        programCourseId: curriculumId,
        code: 'MATH',
        name: 'Mathematics',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('acquires the catalog lock before reading the program course', async () => {
    await service.createCurriculum({
      programCourseId: curriculumId,
      code: 'MATH',
      name: 'Mathematics',
    });

    expect(tx.$executeRaw).toHaveBeenCalledOnce();

    expect(tx.$executeRaw.mock.invocationCallOrder[0]!).toBeLessThan(
      tx.programCourse.findUnique.mock.invocationCallOrder[0]!,
    );
  });

  it('validates academic relationships before creating a curriculum', async () => {
    await service.createCurriculum({
      programCourseId: curriculumId,
      code: 'MATH',
      name: 'Mathematics',
    });

    expect(tx.academicTerm.findUnique).toHaveBeenCalledOnce();
    expect(tx.subject.findUnique).toHaveBeenCalledOnce();

    expect(tx.subject.findUnique.mock.invocationCallOrder[0]!).toBeLessThan(
      tx.curriculum.create.mock.invocationCallOrder[0]!,
    );
  });

  it('rejects a course with a missing academic term', async () => {
    tx.academicTerm.findUnique.mockResolvedValue(null);

    await expect(
      service.createCurriculum({
        programCourseId: curriculumId,
        code: 'MATH',
        name: 'Mathematics',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(tx.curriculum.create).not.toHaveBeenCalled();
  });

  it('rejects a course with an inactive subject', async () => {
    tx.subject.findUnique.mockResolvedValue({
      academicAuthorityId: 'authority-1',
      status: CatalogStatus.INACTIVE,
    });

    await expect(
      service.createCurriculum({
        programCourseId: curriculumId,
        code: 'MATH',
        name: 'Mathematics',
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.curriculum.create).not.toHaveBeenCalled();
  });

  it('rejects a course with a subject from another authority', async () => {
    tx.subject.findUnique.mockResolvedValue({
      academicAuthorityId: 'authority-2',
      status: CatalogStatus.ACTIVE,
    });

    await expect(
      service.createCurriculum({
        programCourseId: curriculumId,
        code: 'MATH',
        name: 'Mathematics',
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.curriculum.create).not.toHaveBeenCalled();
  });

  it('locks the curriculum before creating version one', async () => {
    await service.createVersion(
      curriculumId,
      {
        title: 'Mathematics Version 1',
      },
      actorId,
    );

    expect(locks.lockCurriculum).toHaveBeenCalledWith(tx, curriculumId);

    expect(tx.curriculumVersion.create).toHaveBeenCalledWith({
      data: {
        curriculumId,
        version: 1,
        title: 'Mathematics Version 1',
        status: CurriculumStatus.DRAFT,
        defaultLocale: 'en',
        createdByUserId: actorId,
      },
    });
  });

  it('increments the existing maximum version', async () => {
    tx.curriculumVersion.aggregate.mockResolvedValue({
      _max: {
        version: 4,
      },
    });

    await service.createVersion(
      curriculumId,
      {
        title: 'Version 5',
      },
      actorId,
    );

    expect(tx.curriculumVersion.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        version: 5,
      }),
    });
  });

  it('creates units through a draft transaction', async () => {
    await service.createUnit(versionId, {
      ...content,
      type: CurriculumUnitType.CHAPTER,
    });

    expect(transactions.executeDraft).toHaveBeenCalledWith(versionId, expect.any(Function));

    expect(tx.curriculumUnit.create).toHaveBeenCalledWith({
      data: {
        ...content,
        type: CurriculumUnitType.CHAPTER,
        curriculumVersionId: versionId,
      },
    });
  });

  it('rejects parents outside the selected version', async () => {
    tx.curriculumUnit.findFirst.mockResolvedValue(null);

    await expect(
      service.createUnit(versionId, {
        ...content,
        type: CurriculumUnitType.TOPIC,
        parentUnitId: unitId,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(tx.curriculumUnit.create).not.toHaveBeenCalled();
  });

  it('creates a concept inside its selected version', async () => {
    await service.createConcept(versionId, {
      ...content,
      curriculumUnitId: unitId,
      type: LearningConceptType.INTERACTIVE,
    });

    expect(tx.curriculumUnit.findFirst).toHaveBeenCalledWith({
      where: {
        id: unitId,
        curriculumVersionId: versionId,
      },
    });

    expect(tx.learningConcept.create).toHaveBeenCalledOnce();
  });

  it('rejects concepts targeting unrelated units', async () => {
    tx.curriculumUnit.findFirst.mockResolvedValue(null);

    await expect(
      service.createConcept(versionId, {
        ...content,
        curriculumUnitId: unitId,
        type: LearningConceptType.INTERACTIVE,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(tx.learningConcept.create).not.toHaveBeenCalled();
  });

  it('creates objectives inside the selected concept', async () => {
    await service.createObjective(versionId, conceptId, {
      ...content,
      type: LearningObjectiveType.APPLICATION,
    });

    expect(tx.learningConcept.findFirst).toHaveBeenCalledWith({
      where: {
        id: conceptId,
        curriculumVersionId: versionId,
      },
    });

    expect(tx.learningObjective.create).toHaveBeenCalledOnce();
  });

  it('rejects objectives targeting unrelated concepts', async () => {
    tx.learningConcept.findFirst.mockResolvedValue(null);

    await expect(
      service.createObjective(versionId, conceptId, {
        ...content,
        type: LearningObjectiveType.APPLICATION,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(tx.learningObjective.create).not.toHaveBeenCalled();
  });

  it('does not write to a non-editable version', async () => {
    transactions.executeDraft.mockRejectedValue(
      new ConflictException('Curriculum version is not editable'),
    );

    await expect(
      service.createUnit(versionId, {
        ...content,
        type: CurriculumUnitType.CHAPTER,
      }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(tx.curriculumUnit.create).not.toHaveBeenCalled();
  });
});
