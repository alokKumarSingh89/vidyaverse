import { Inject, Injectable } from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service.js';

import type { ProgramCourseQueryDto } from '../dto/program-course-query.dto.js';

import { buildProgramCourseFilter } from '../utils/program-course-filter.util.js';

const REFERENCE_SELECT = {
  id: true,
  code: true,
  name: true,
} as const;

@Injectable()
export class AcademicCatalogQueryService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async listProgramCourses(query: ProgramCourseQueryDto) {
    const where = buildProgramCourseFilter(query);

    const { page, limit } = query;

    return this.prisma.$transaction(
      async (tx) => {
        const total = await tx.programCourse.count({ where });

        const courses = await tx.programCourse.findMany({
          where,
          skip: (page - 1) * limit,
          take: limit,

          orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }, { id: 'asc' }],

          select: {
            id: true,
            code: true,
            requirementType: true,

            subject: {
              select: REFERENCE_SELECT,
            },

            academicSpecialization: {
              select: REFERENCE_SELECT,
            },

            academicTerm: {
              select: {
                ...REFERENCE_SELECT,

                academicLevel: {
                  select: {
                    ...REFERENCE_SELECT,

                    academicProgram: {
                      select: {
                        ...REFERENCE_SELECT,

                        educationStage: {
                          select: REFERENCE_SELECT,
                        },

                        academicAuthority: {
                          select: {
                            ...REFERENCE_SELECT,

                            educationSystem: {
                              select: REFERENCE_SELECT,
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
        });

        const items = courses.map((course) => {
          const term = course.academicTerm;
          const level = term.academicLevel;
          const program = level.academicProgram;
          const authority = program.academicAuthority;

          return {
            id: course.id,
            code: course.code,
            requirementType: course.requirementType,
            subject: course.subject,
            specialization: course.academicSpecialization,
            term: {
              id: term.id,
              code: term.code,
              name: term.name,
            },
            level: {
              id: level.id,
              code: level.code,
              name: level.name,
            },
            program: {
              id: program.id,
              code: program.code,
              name: program.name,
            },
            stage: program.educationStage,
            authority: {
              id: authority.id,
              code: authority.code,
              name: authority.name,
            },
            educationSystem: authority.educationSystem,
          };
        });

        return {
          items,
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
            hasMore: page * limit < total,
          },
        };
      },
      {
        isolationLevel: 'RepeatableRead',
        maxWait: 5000,
        timeout: 10000,
      },
    );
  }
}
