import { ConflictException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../../generated/prisma/client.js';

import type { SaveProgramCourseDto } from '../dto/save-program-course.dto.js';

import { resolveProgramCourseRelations } from './program-course-relations.util.js';

const input: SaveProgramCourseDto = {
  code: 'MATH101',
  academicTermId: 'term-1',
  subjectId: 'subject-1',
  academicSpecializationId: null,
  requirementType: 'CORE',
  credits: 3.5,
  theoryHours: 45,
  practicalHours: 15,
  sortOrder: 1,
  status: 'ACTIVE',
};

function fixture() {
  const term = {
    academicProgramId: 'program-1',
    status: 'ACTIVE',
    academicLevel: {
      status: 'ACTIVE',
      academicProgram: {
        id: 'program-1',
        academicAuthorityId: 'authority-1',
        status: 'ACTIVE',
        educationStage: {
          status: 'ACTIVE',
        },
        academicAuthority: {
          status: 'ACTIVE',
          educationSystem: {
            status: 'ACTIVE',
          },
        },
      },
    },
  };

  const subject = {
    academicAuthorityId: 'authority-1',
    status: 'ACTIVE',
  };

  const specialization = {
    academicProgramId: 'program-1',
    status: 'ACTIVE',
  };

  const mocks = {
    academicTerm: {
      findUnique: vi.fn().mockResolvedValue(term),
    },
    subject: {
      findUnique: vi.fn().mockResolvedValue(subject),
    },
    academicSpecialization: {
      findUnique: vi.fn().mockResolvedValue(specialization),
    },
  };

  return {
    term,
    subject,
    specialization,
    mocks,
    tx: mocks as unknown as Prisma.TransactionClient,
  };
}

describe('resolveProgramCourseRelations', () => {
  it('derives the program from the academic term', async () => {
    const { tx } = fixture();

    await expect(resolveProgramCourseRelations(tx, input)).resolves.toEqual({
      academicProgramId: 'program-1',
      academicTermId: 'term-1',
      subjectId: 'subject-1',
      academicSpecializationId: null,
    });
  });

  it('rejects a missing academic term', async () => {
    const { tx, mocks } = fixture();

    mocks.academicTerm.findUnique.mockResolvedValue(null);

    await expect(resolveProgramCourseRelations(tx, input)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects a missing subject', async () => {
    const { tx, mocks } = fixture();

    mocks.subject.findUnique.mockResolvedValue(null);

    await expect(resolveProgramCourseRelations(tx, input)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects a subject owned by another authority', async () => {
    const { tx, subject } = fixture();

    subject.academicAuthorityId = 'authority-2';

    await expect(resolveProgramCourseRelations(tx, input)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('accepts a specialization from the same program', async () => {
    const { tx } = fixture();

    const result = await resolveProgramCourseRelations(tx, {
      ...input,
      academicSpecializationId: 'specialization-1',
    });

    expect(result.academicSpecializationId).toBe('specialization-1');
  });

  it('rejects a missing specialization', async () => {
    const { tx, mocks } = fixture();

    mocks.academicSpecialization.findUnique.mockResolvedValue(null);

    await expect(
      resolveProgramCourseRelations(tx, {
        ...input,
        academicSpecializationId: 'specialization-1',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects a specialization from another program', async () => {
    const { tx, specialization } = fixture();

    specialization.academicProgramId = 'program-2';

    await expect(
      resolveProgramCourseRelations(tx, {
        ...input,
        academicSpecializationId: 'specialization-1',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects an inactive term for an active course', async () => {
    const { tx, term } = fixture();

    term.status = 'INACTIVE';

    await expect(resolveProgramCourseRelations(tx, input)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rejects an inactive academic level', async () => {
    const { tx, term } = fixture();

    term.academicLevel.status = 'INACTIVE';

    await expect(resolveProgramCourseRelations(tx, input)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rejects an archived academic program', async () => {
    const { tx, term } = fixture();

    term.academicLevel.academicProgram.status = 'ARCHIVED';

    await expect(resolveProgramCourseRelations(tx, input)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rejects an inactive education stage', async () => {
    const { tx, term } = fixture();

    term.academicLevel.academicProgram.educationStage.status = 'INACTIVE';

    await expect(resolveProgramCourseRelations(tx, input)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rejects an inactive academic authority', async () => {
    const { tx, term } = fixture();

    term.academicLevel.academicProgram.academicAuthority.status = 'INACTIVE';

    await expect(resolveProgramCourseRelations(tx, input)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rejects an inactive education system', async () => {
    const { tx, term } = fixture();

    term.academicLevel.academicProgram.academicAuthority.educationSystem.status = 'INACTIVE';

    await expect(resolveProgramCourseRelations(tx, input)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rejects an inactive subject', async () => {
    const { tx, subject } = fixture();

    subject.status = 'INACTIVE';

    await expect(resolveProgramCourseRelations(tx, input)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rejects an inactive specialization', async () => {
    const { tx, specialization } = fixture();

    specialization.status = 'INACTIVE';

    await expect(
      resolveProgramCourseRelations(tx, {
        ...input,
        academicSpecializationId: 'specialization-1',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('allows an inactive course with an inactive parent', async () => {
    const { tx, term } = fixture();

    term.status = 'INACTIVE';

    await expect(
      resolveProgramCourseRelations(tx, {
        ...input,
        status: 'INACTIVE',
      }),
    ).resolves.toMatchObject({
      academicProgramId: 'program-1',
    });
  });

  it('does not query specialization for a general course', async () => {
    const { tx, mocks } = fixture();

    await resolveProgramCourseRelations(tx, input);

    expect(mocks.academicSpecialization.findUnique).not.toHaveBeenCalled();
  });
});
