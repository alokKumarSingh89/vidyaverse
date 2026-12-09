import { Inject, Injectable, NotFoundException } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { PrismaService } from '../../database/prisma.service.js';

import type { EducationSystemQueryDto } from '../dto/education-system.dto.js';

import type { SaveEducationStageDto } from '../dto/education-stage.dto.js';

import {
  assertUnreferenced,
  catalogPagination,
  withCatalogMutation,
} from '../utils/catalog-transaction.util.js';

const SELECT = {
  id: true,
  code: true,
  name: true,
  description: true,
  status: true,
  sortOrder: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      programs: true,
    },
  },
} as const satisfies Prisma.EducationStageSelect;

type RecordType = Prisma.EducationStageGetPayload<{
  select: typeof SELECT;
}>;

function serialize(record: RecordType) {
  const { _count, ...value } = record;

  return {
    ...value,
    programCount: _count.programs,
  };
}

function saveData(input: SaveEducationStageDto) {
  return {
    code: input.code,
    name: input.name,
    description: input.description ?? null,
    sortOrder: input.sortOrder,
    status: input.status,
  };
}

@Injectable()
export class EducationStageService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async list(query: EducationSystemQueryDto) {
    const search = query.search?.trim();

    const where: Prisma.EducationStageWhereInput = {
      ...(query.status ? { status: query.status } : {}),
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
        const total = await tx.educationStage.count({ where });

        const items = await tx.educationStage.findMany({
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
    const record = await this.prisma.educationStage.findUnique({
      where: { id },
      select: SELECT,
    });

    if (!record) {
      throw new NotFoundException('Education stage not found');
    }

    return serialize(record);
  }

  async create(input: SaveEducationStageDto) {
    return withCatalogMutation(this.prisma, async (tx) => {
      const record = await tx.educationStage.create({
        data: saveData(input),
        select: SELECT,
      });

      return serialize(record);
    });
  }

  async update(id: string, input: SaveEducationStageDto) {
    return withCatalogMutation(this.prisma, async (tx) => {
      const existing = await tx.educationStage.findUnique({
        where: { id },
        select: { id: true },
      });

      if (!existing) {
        throw new NotFoundException('Education stage not found');
      }

      if (input.status !== 'ACTIVE') {
        const activePrograms = await tx.academicProgram.count({
          where: {
            educationStageId: id,
            status: 'ACTIVE',
          },
        });

        assertUnreferenced(activePrograms, 'Deactivate dependent academic programs first');
      }

      const record = await tx.educationStage.update({
        where: { id },
        data: saveData(input),
        select: SELECT,
      });

      return serialize(record);
    });
  }

  async remove(id: string): Promise<void> {
    await withCatalogMutation(this.prisma, async (tx) => {
      const record = await tx.educationStage.findUnique({
        where: { id },
        select: {
          _count: {
            select: { programs: true },
          },
        },
      });

      if (!record) {
        throw new NotFoundException('Education stage not found');
      }

      assertUnreferenced(
        record._count.programs,
        'This education stage is referenced by academic programs',
      );

      await tx.educationStage.delete({
        where: { id },
      });
    });
  }
}
