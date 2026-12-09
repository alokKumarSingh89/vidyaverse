import type { PrismaClient } from '../../src/generated/prisma/client.js';

export async function auditAcademicIntegrity(prisma: PrismaClient) {
  const courses = await prisma.programCourse.findMany({
    select: {
      id: true,
      code: true,
      status: true,
      academicProgramId: true,

      subject: {
        select: {
          id: true,
          code: true,
          name: true,
          status: true,
          academicAuthorityId: true,
        },
      },

      academicSpecialization: {
        select: {
          id: true,
          academicProgramId: true,
          status: true,
        },
      },

      academicTerm: {
        select: {
          id: true,
          status: true,

          academicLevel: {
            select: {
              status: true,

              academicProgram: {
                select: {
                  id: true,
                  code: true,
                  status: true,
                  academicAuthorityId: true,

                  educationStage: {
                    select: {
                      status: true,
                    },
                  },

                  academicAuthority: {
                    select: {
                      code: true,
                      status: true,

                      educationSystem: {
                        select: {
                          status: true,
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },

      _count: {
        select: {
          curricula: true,
        },
      },
    },
  });

  return courses.flatMap((course) => {
    const term = course.academicTerm;
    const level = term.academicLevel;
    const program = level.academicProgram;

    const issues: string[] = [];

    if (course.subject.academicAuthorityId !== program.academicAuthorityId) {
      issues.push('SUBJECT_AUTHORITY_MISMATCH');
    }

    if (course.academicProgramId !== program.id) {
      issues.push('PROGRAM_MISMATCH');
    }

    if (
      course.academicSpecialization &&
      course.academicSpecialization.academicProgramId !== program.id
    ) {
      issues.push('SPECIALIZATION_PROGRAM_MISMATCH');
    }

    if (course.status === 'ACTIVE') {
      const statuses = [
        term.status,
        level.status,
        program.status,
        program.educationStage.status,
        program.academicAuthority.status,
        program.academicAuthority.educationSystem.status,
        course.subject.status,
      ];

      if (course.academicSpecialization) {
        statuses.push(course.academicSpecialization.status);
      }

      if (statuses.some((status) => status !== 'ACTIVE')) {
        issues.push('INACTIVE_ACADEMIC_RELATIONSHIP');
      }
    }

    if (issues.length === 0) {
      return [];
    }

    return [
      {
        courseId: course.id,
        courseCode: course.code,
        subjectCode: course.subject.code,
        programCode: program.code,
        authorityCode: program.academicAuthority.code,
        curriculumCount: course._count.curricula,
        issues,
      },
    ];
  });
}
