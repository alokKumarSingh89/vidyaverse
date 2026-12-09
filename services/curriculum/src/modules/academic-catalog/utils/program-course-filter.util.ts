import type { Prisma } from '../../../generated/prisma/client.js';

import type { ProgramCourseQueryDto } from '../dto/program-course-query.dto.js';

export function buildProgramCourseFilter(
  query: ProgramCourseQueryDto,
): Prisma.ProgramCourseWhereInput {
  const search = query.search?.normalize('NFC').trim();

  return {
    status: 'ACTIVE',

    ...(query.academicProgramId ? { academicProgramId: query.academicProgramId } : {}),

    ...(query.academicTermId ? { academicTermId: query.academicTermId } : {}),

    subject: {
      status: 'ACTIVE',
      academicAuthority: {
        status: 'ACTIVE',
        educationSystem: {
          status: 'ACTIVE',
        },
      },
    },

    academicTerm: {
      status: 'ACTIVE',

      ...(query.academicLevelId ? { academicLevelId: query.academicLevelId } : {}),

      academicLevel: {
        status: 'ACTIVE',

        academicProgram: {
          status: 'ACTIVE',

          educationStage: {
            status: 'ACTIVE',
          },

          ...(query.academicAuthorityId ? { academicAuthorityId: query.academicAuthorityId } : {}),

          academicAuthority: {
            status: 'ACTIVE',

            ...(query.educationSystemId ? { educationSystemId: query.educationSystemId } : {}),

            educationSystem: {
              status: 'ACTIVE',
            },
          },
        },
      },
    },

    AND: [
      {
        OR: [{ academicSpecializationId: null }, { academicSpecialization: { status: 'ACTIVE' } }],
      },

      ...(search
        ? [
            {
              OR: [
                {
                  code: {
                    contains: search,
                    mode: 'insensitive' as const,
                  },
                },
                {
                  subject: {
                    name: {
                      contains: search,
                      mode: 'insensitive' as const,
                    },
                  },
                },
              ],
            },
          ]
        : []),
    ],
  };
}
