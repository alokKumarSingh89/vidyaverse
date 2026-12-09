import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../database/prisma.service.js';

import type { AcademicTermQueryDto, SaveAcademicTermDto } from '../dto/academic-term.dto.js';

import {
  assertUnreferenced,
  catalogPagination,
  withCatalogMutation,
} from '../utils/catalog-transaction.util.js';

const SELECT = {
  id: true,
  code: true,
  name: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  type: true,
  sortOrder: true,
  academicProgramId: true,
  academicLevelId: true,
  academicLevel: {
    select: {
      id: true,
      code: true,
      name: true,
      status: true,
      academicProgram: {
        select: {
          id: true,
          code: true,
          name: true,
          academicAuthorityId: true,
        },
      },
    },
  },
  _count: {
    select: {
      programCourses: true,
    },
  },
} as const satisfies Prisma.AcademicTermSelect;

type RecordType = Prisma.AcademicTermGetPayload<{
  select: typeof SELECT;
}>;

function serialize(record: RecordType) {
  const { _count, ...value } = record;

  return {
    ...value,
    academicAuthorityId: record.academicLevel.academicProgram.academicAuthorityId,
    programCourseCount: _count.programCourses,
  };
}

function saveData(input: SaveAcademicTermDto) {
  return {
    code: input.code,
    name: input.name,
    status: input.status,
    type: input.type,
    sortOrder: input.sortOrder,
  };
}

async function validateParents(tx: Prisma.TransactionClient, input: SaveAcademicTermDto) {
  const academicLevel = await tx.academicLevel.findUnique({
    where: { id: input.academicLevelId },
    select: { status: true, academicProgramId: true },
  });

  if (!academicLevel) {
    throw new NotFoundException('Academic level not found');
  }

  if (input.status === 'ACTIVE' && academicLevel.status !== 'ACTIVE') {
    throw new ConflictException('An active record requires an active academic level');
  }

  return {
    academicLevelId: input.academicLevelId,
    academicProgramId: academicLevel.academicProgramId,
  };
}

@Injectable()
export class AcademicTermService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async list(query: AcademicTermQueryDto) {
    const search = query.search?.trim();

    const where: Prisma.AcademicTermWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.academicLevelId ? { academicLevelId: query.academicLevelId } : {}),
      ...(query.academicProgramId ? { academicProgramId: query.academicProgramId } : {}),
      ...(query.type ? { type: query.type } : {}),
      ...(search
        ? {
            OR: [
              { code: { contains: search, mode: 'insensitive' } },
              { name: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    return this.prisma.$transaction(
      async (tx) => {
        const total = await tx.academicTerm.count({ where });

        const items = await tx.academicTerm.findMany({
          where,
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }, { id: 'asc' }],
          select: SELECT,
        });

        return {
          items: items.map(serialize),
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
    const record = await this.prisma.academicTerm.findUnique({
      where: { id },
      select: SELECT,
    });

    if (!record) {
      throw new NotFoundException('Academic term not found');
    }

    return serialize(record);
  }

  async create(input: SaveAcademicTermDto) {
    return withCatalogMutation(this.prisma, async (tx) => {
      const parents = await validateParents(tx, input);

      const record = await tx.academicTerm.create({
        data: {
          ...saveData(input),
          ...parents,
        },
        select: SELECT,
      });

      return serialize(record);
    });
  }

  async update(id: string, input: SaveAcademicTermDto) {
    return withCatalogMutation(this.prisma, async (tx) => {
      const existing = await tx.academicTerm.findUnique({
        where: { id },
        select: SELECT,
      });

      if (!existing) {
        throw new NotFoundException('Academic term not found');
      }

      if (existing.academicLevelId !== input.academicLevelId) {
        throw new ConflictException('Academic level cannot be changed after creation');
      }

      await validateParents(tx, input);

      if (input.status !== 'ACTIVE') {
        assertUnreferenced(
          await tx.programCourse.count({
            where: { academicTermId: id, status: 'ACTIVE' },
          }),
          'Deactivate dependent programCourses first',
        );
      }

      const record = await tx.academicTerm.update({
        where: { id },
        data: saveData(input),
        select: SELECT,
      });

      return serialize(record);
    });
  }

  async remove(id: string): Promise<void> {
    await withCatalogMutation(this.prisma, async (tx) => {
      const record = await tx.academicTerm.findUnique({
        where: { id },
        select: SELECT,
      });

      if (!record) {
        throw new NotFoundException('Academic term not found');
      }

      assertUnreferenced(
        record._count.programCourses,
        'This record has dependent academic records or translations',
      );

      await tx.academicTerm.delete({
        where: { id },
      });
    });
  }
}
