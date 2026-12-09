import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../database/prisma.service.js';

import type {
  ManageProgramCourseQueryDto,
  SaveProgramCourseDto,
} from '../dto/save-program-course.dto.js';

import {
  assertUnreferenced,
  catalogPagination,
  withCatalogMutation,
} from '../utils/catalog-transaction.util.js';

import { resolveProgramCourseRelations } from '../utils/program-course-relations.util.js';

const RELATION_SELECT = {
  id: true,
  code: true,
  name: true,
  status: true,
} as const;

const SELECT = {
  id: true,
  code: true,
  academicProgramId: true,
  academicTermId: true,
  academicSpecializationId: true,
  subjectId: true,
  requirementType: true,
  credits: true,
  theoryHours: true,
  practicalHours: true,
  sortOrder: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  academicTerm: {
    select: {
      ...RELATION_SELECT,
      academicProgramId: true,
      academicLevel: {
        select: {
          ...RELATION_SELECT,
          academicProgram: {
            select: {
              ...RELATION_SELECT,
              academicAuthorityId: true,
            },
          },
        },
      },
    },
  },
  academicSpecialization: {
    select: RELATION_SELECT,
  },
  subject: {
    select: RELATION_SELECT,
  },
  _count: {
    select: {
      curricula: true,
    },
  },
} as const satisfies Prisma.ProgramCourseSelect;

type CourseRecord = Prisma.ProgramCourseGetPayload<{
  select: typeof SELECT;
}>;

function serialize(record: CourseRecord) {
  const { _count, credits, ...value } = record;

  return {
    ...value,
    name: record.subject.name,
    academicProgram: record.academicTerm.academicLevel.academicProgram,
    credits: credits === null ? null : credits.toNumber(),
    curriculumCount: _count.curricula,
  };
}

function saveData(input: SaveProgramCourseDto) {
  return {
    code: input.code,
    requirementType: input.requirementType,
    credits: input.credits ?? null,
    theoryHours: input.theoryHours ?? null,
    practicalHours: input.practicalHours ?? null,
    sortOrder: input.sortOrder,
    status: input.status,
  };
}

@Injectable()
export class ProgramCourseService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async list(query: ManageProgramCourseQueryDto) {
    const search = query.search?.normalize('NFC').trim();

    const where: Prisma.ProgramCourseWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.academicProgramId ? { academicProgramId: query.academicProgramId } : {}),
      ...(query.academicTermId ? { academicTermId: query.academicTermId } : {}),
      ...(query.subjectId ? { subjectId: query.subjectId } : {}),
      ...(query.requirementType ? { requirementType: query.requirementType } : {}),
      ...(search
        ? {
            OR: [
              {
                code: {
                  contains: search,
                  mode: 'insensitive',
                },
              },
              {
                subject: {
                  name: {
                    contains: search,
                    mode: 'insensitive',
                  },
                },
              },
            ],
          }
        : {}),
    };

    return this.prisma.$transaction(
      async (tx) => {
        const total = await tx.programCourse.count({ where });

        const records = await tx.programCourse.findMany({
          where,
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }, { id: 'asc' }],
          select: SELECT,
        });

        return {
          items: records.map(serialize),
          pagination: catalogPagination(query.page, query.limit, total),
        };
      },
      {
        isolationLevel: 'RepeatableRead',
        maxWait: 5000,
        timeout: 10000,
      },
    );
  }

  async get(id: string) {
    const record = await this.prisma.programCourse.findUnique({
      where: { id },
      select: SELECT,
    });

    if (!record) {
      throw new NotFoundException('Program course not found');
    }

    return serialize(record);
  }

  async create(input: SaveProgramCourseDto) {
    return withCatalogMutation(this.prisma, async (tx) => {
      const relations = await resolveProgramCourseRelations(tx, input);

      const record = await tx.programCourse.create({
        data: {
          ...saveData(input),
          ...relations,
        },
        select: SELECT,
      });

      return serialize(record);
    });
  }

  async update(id: string, input: SaveProgramCourseDto) {
    return withCatalogMutation(this.prisma, async (tx) => {
      const existing = await tx.programCourse.findUnique({
        where: { id },
        select: SELECT,
      });

      if (!existing) {
        throw new NotFoundException('Program course not found');
      }

      if (
        existing.academicTermId !== input.academicTermId ||
        existing.subjectId !== input.subjectId ||
        existing.academicSpecializationId !== (input.academicSpecializationId ?? null)
      ) {
        throw new ConflictException('Course relationships cannot be changed after creation');
      }

      await resolveProgramCourseRelations(tx, input);

      if (input.status !== 'ACTIVE') {
        const nonArchivedCurricula = await tx.curriculum.count({
          where: {
            programCourseId: id,
            status: { not: 'ARCHIVED' },
          },
        });

        assertUnreferenced(
          nonArchivedCurricula,
          'Archive dependent curricula before deactivating this course',
        );
      }

      const record = await tx.programCourse.update({
        where: { id },
        data: saveData(input),
        select: SELECT,
      });

      return serialize(record);
    });
  }

  async remove(id: string): Promise<void> {
    await withCatalogMutation(this.prisma, async (tx) => {
      const existing = await tx.programCourse.findUnique({
        where: { id },
        select: SELECT,
      });

      if (!existing) {
        throw new NotFoundException('Program course not found');
      }

      assertUnreferenced(
        existing._count.curricula,
        'A course containing curricula cannot be deleted',
      );

      await tx.programCourse.delete({
        where: { id },
      });
    });
  }
}
