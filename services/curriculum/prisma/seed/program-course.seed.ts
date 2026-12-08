import type { PrismaClient } from '../../src/generated/prisma/client.js';

import { PROGRAM_COURSE_CATALOG } from './program-course.catalog.js';

export async function seedProgramCourses(prisma: PrismaClient): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const system = await tx.educationSystem.findUniqueOrThrow({
      where: {
        code: 'IN',
      },
    });

    const subjectAuthority = await tx.academicAuthority.findUniqueOrThrow({
      where: {
        educationSystemId_code: {
          educationSystemId: system.id,
          code: 'VIDYAVERSE',
        },
      },
    });

    for (const definition of PROGRAM_COURSE_CATALOG) {
      const authority = await tx.academicAuthority.findUniqueOrThrow({
        where: {
          educationSystemId_code: {
            educationSystemId: system.id,
            code: definition.authorityCode,
          },
        },
      });

      const program = await tx.academicProgram.findUniqueOrThrow({
        where: {
          academicAuthorityId_code: {
            academicAuthorityId: authority.id,
            code: definition.programCode,
          },
        },
      });

      const level = await tx.academicLevel.findUniqueOrThrow({
        where: {
          academicProgramId_code: {
            academicProgramId: program.id,
            code: definition.levelCode,
          },
        },
      });

      const term = await tx.academicTerm.findUniqueOrThrow({
        where: {
          academicLevelId_code: {
            academicLevelId: level.id,
            code: definition.termCode,
          },
        },
      });

      const subject = await tx.subject.findUniqueOrThrow({
        where: {
          academicAuthorityId_code: {
            academicAuthorityId: subjectAuthority.id,
            code: definition.subjectCode,
          },
        },
      });

      await tx.programCourse.upsert({
        where: {
          academicTermId_code: {
            academicTermId: term.id,
            code: definition.subjectCode,
          },
        },

        create: {
          academicProgramId: program.id,
          academicTermId: term.id,
          subjectId: subject.id,
          code: definition.subjectCode,
          requirementType: definition.requirementType,
          credits: definition.credits ?? null,
        },

        update: {},
      });
    }
  });
}
