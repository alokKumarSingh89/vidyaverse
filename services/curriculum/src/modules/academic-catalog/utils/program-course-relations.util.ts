import { ConflictException, NotFoundException } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import type { SaveProgramCourseDto } from '../dto/save-program-course.dto.js';

export async function resolveProgramCourseRelations(
  tx: Prisma.TransactionClient,
  input: SaveProgramCourseDto,
) {
  const term = await tx.academicTerm.findUnique({
    where: { id: input.academicTermId },
    select: {
      academicProgramId: true,
      status: true,
      academicLevel: {
        select: {
          status: true,
          academicProgram: {
            select: {
              id: true,
              academicAuthorityId: true,
              status: true,
              educationStage: {
                select: { status: true },
              },
              academicAuthority: {
                select: {
                  status: true,
                  educationSystem: {
                    select: { status: true },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!term) {
    throw new NotFoundException('Academic term not found');
  }

  const program = term.academicLevel.academicProgram;

  const subject = await tx.subject.findUnique({
    where: { id: input.subjectId },
    select: {
      academicAuthorityId: true,
      status: true,
    },
  });

  if (!subject) {
    throw new NotFoundException('Subject not found');
  }

  if (subject.academicAuthorityId !== program.academicAuthorityId) {
    throw new ConflictException('Subject must belong to the program academic authority');
  }

  const statuses: string[] = [
    term.status,
    term.academicLevel.status,
    program.status,
    program.educationStage.status,
    program.academicAuthority.status,
    program.academicAuthority.educationSystem.status,
    subject.status,
  ];

  if (input.academicSpecializationId) {
    const specialization = await tx.academicSpecialization.findUnique({
      where: { id: input.academicSpecializationId },
      select: {
        academicProgramId: true,
        status: true,
      },
    });

    if (!specialization) {
      throw new NotFoundException('Academic specialization not found');
    }

    if (specialization.academicProgramId !== term.academicProgramId) {
      throw new ConflictException('Specialization must belong to the selected program');
    }

    statuses.push(specialization.status);
  }

  if (input.status === 'ACTIVE' && statuses.some((status) => status !== 'ACTIVE')) {
    throw new ConflictException('An active course requires an active academic hierarchy');
  }

  return {
    academicProgramId: term.academicProgramId,
    academicTermId: input.academicTermId,
    subjectId: input.subjectId,
    academicSpecializationId: input.academicSpecializationId ?? null,
  };
}
