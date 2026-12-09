import type { PrismaClient } from '../../src/generated/prisma/client.js';

import { seedSubjects } from '../../prisma/seed/subject.seed.js';

import { PROGRAM_COURSE_CATALOG } from '../../prisma/seed/program-course.catalog.js';

export async function repairSeededCourseRelationships(prisma: PrismaClient): Promise<void> {
  const databases = await prisma.$queryRaw<{ database: string }[]>`
    SELECT current_database() AS database
  `;

  if (databases[0]?.database !== 'curriculum_test_db') {
    throw new Error('Seed relationship repair is restricted to curriculum_test_db');
  }

  await seedSubjects(prisma);

  await prisma.$transaction(async (tx) => {
    for (const definition of PROGRAM_COURSE_CATALOG) {
      const course = await tx.programCourse.findFirst({
        where: {
          code: definition.subjectCode,

          academicTerm: {
            code: definition.termCode,

            academicLevel: {
              code: definition.levelCode,

              academicProgram: {
                code: definition.programCode,

                academicAuthority: {
                  code: definition.authorityCode,

                  educationSystem: {
                    code: 'IN',
                  },
                },
              },
            },
          },
        },

        select: {
          id: true,
          subjectId: true,

          subject: {
            select: {
              code: true,

              academicAuthority: {
                select: {
                  code: true,
                },
              },
            },
          },

          academicTerm: {
            select: {
              academicLevel: {
                select: {
                  academicProgram: {
                    select: {
                      academicAuthorityId: true,
                    },
                  },
                },
              },
            },
          },
        },
      });

      if (!course) {
        continue;
      }

      const authorityId = course.academicTerm.academicLevel.academicProgram.academicAuthorityId;

      const subject = await tx.subject.findUniqueOrThrow({
        where: {
          academicAuthorityId_code: {
            academicAuthorityId: authorityId,
            code: definition.subjectCode,
          },
        },
      });

      if (course.subjectId === subject.id) {
        continue;
      }

      if (
        course.subject.code !== definition.subjectCode ||
        course.subject.academicAuthority.code !== 'VIDYAVERSE'
      ) {
        throw new Error(`Unexpected subject relationship for course ${course.id}`);
      }

      await tx.programCourse.update({
        where: {
          id: course.id,
        },

        data: {
          subjectId: subject.id,
        },
      });
    }
  });
}
