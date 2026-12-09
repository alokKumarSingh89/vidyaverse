import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../database/prisma.service.js';

import type { AcademicLevelQueryDto, SaveAcademicLevelDto } from '../dto/academic-level.dto.js';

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
  academicProgram: { select: { id: true, code: true, name: true, status: true } },
  _count: {
    select: {
      terms: true,
      translations: true,
    },
  },
} as const satisfies Prisma.AcademicLevelSelect;

type RecordType = Prisma.AcademicLevelGetPayload<{
  select: typeof SELECT;
}>;

function serialize(record: RecordType) {
  const { _count, ...value } = record;

  return {
    ...value,
    termCount: _count.terms,
    translationCount: _count.translations,
  };
}

function saveData(input: SaveAcademicLevelDto) {
  return {
    code: input.code,
    name: input.name,
    status: input.status,
    type: input.type,
    sortOrder: input.sortOrder,
  };
}

async function validateParents(tx: Prisma.TransactionClient, input: SaveAcademicLevelDto) {
  const academicProgram = await tx.academicProgram.findUnique({
    where: { id: input.academicProgramId },
    select: { status: true },
  });

  if (!academicProgram) {
    throw new NotFoundException('Academic program not found');
  }

  if (input.status === 'ACTIVE' && academicProgram.status !== 'ACTIVE') {
    throw new ConflictException('An active record requires an active academic program');
  }

  return { academicProgramId: input.academicProgramId };
}

@Injectable()
export class AcademicLevelService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async list(query: AcademicLevelQueryDto) {
    const search = query.search?.trim();

    const where: Prisma.AcademicLevelWhereInput = {
      ...(query.status ? { status: query.status } : {}),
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
        const total = await tx.academicLevel.count({ where });

        const items = await tx.academicLevel.findMany({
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
    const record = await this.prisma.academicLevel.findUnique({
      where: { id },
      select: SELECT,
    });

    if (!record) {
      throw new NotFoundException('Academic level not found');
    }

    return serialize(record);
  }

  async create(input: SaveAcademicLevelDto) {
    return withCatalogMutation(this.prisma, async (tx) => {
      const parents = await validateParents(tx, input);

      const record = await tx.academicLevel.create({
        data: {
          ...saveData(input),
          ...parents,
        },
        select: SELECT,
      });

      return serialize(record);
    });
  }

  async update(id: string, input: SaveAcademicLevelDto) {
    return withCatalogMutation(this.prisma, async (tx) => {
      const existing = await tx.academicLevel.findUnique({
        where: { id },
        select: SELECT,
      });

      if (!existing) {
        throw new NotFoundException('Academic level not found');
      }

      if (existing.academicProgramId !== input.academicProgramId) {
        throw new ConflictException('Academic program cannot be changed after creation');
      }

      await validateParents(tx, input);

      if (input.status !== 'ACTIVE') {
        assertUnreferenced(
          await tx.academicTerm.count({
            where: { academicLevelId: id, status: 'ACTIVE' },
          }),
          'Deactivate dependent terms first',
        );
      }

      const record = await tx.academicLevel.update({
        where: { id },
        data: saveData(input),
        select: SELECT,
      });

      return serialize(record);
    });
  }

  async remove(id: string): Promise<void> {
    await withCatalogMutation(this.prisma, async (tx) => {
      const record = await tx.academicLevel.findUnique({
        where: { id },
        select: SELECT,
      });

      if (!record) {
        throw new NotFoundException('Academic level not found');
      }

      assertUnreferenced(
        record._count.terms + record._count.translations,
        'This record has dependent academic records or translations',
      );

      await tx.academicLevel.delete({
        where: { id },
      });
    });
  }
}
