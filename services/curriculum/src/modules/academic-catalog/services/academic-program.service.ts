import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../database/prisma.service.js';

import type {
  AcademicProgramQueryDto,
  SaveAcademicProgramDto,
} from '../dto/academic-program.dto.js';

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
  deliveryMode: true,
  durationMonths: true,
  description: true,
  academicAuthorityId: true,
  educationStageId: true,
  academicAuthority: { select: { id: true, code: true, name: true, status: true } },
  educationStage: { select: { id: true, code: true, name: true, status: true } },
  _count: {
    select: {
      levels: true,
      specializations: true,
      translations: true,
    },
  },
} as const satisfies Prisma.AcademicProgramSelect;

type RecordType = Prisma.AcademicProgramGetPayload<{
  select: typeof SELECT;
}>;

function serialize(record: RecordType) {
  const { _count, ...value } = record;

  return {
    ...value,
    levelCount: _count.levels,
    specializationCount: _count.specializations,
    translationCount: _count.translations,
  };
}

function saveData(input: SaveAcademicProgramDto) {
  return {
    code: input.code,
    name: input.name,
    status: input.status,
    type: input.type,
    deliveryMode: input.deliveryMode,
    durationMonths: input.durationMonths ?? null,
    description: input.description ?? null,
  };
}

async function validateParents(tx: Prisma.TransactionClient, input: SaveAcademicProgramDto) {
  const academicAuthority = await tx.academicAuthority.findUnique({
    where: { id: input.academicAuthorityId },
    select: { status: true },
  });

  if (!academicAuthority) {
    throw new NotFoundException('Academic authority not found');
  }

  if (input.status === 'ACTIVE' && academicAuthority.status !== 'ACTIVE') {
    throw new ConflictException('An active record requires an active academic authority');
  }

  const educationStage = await tx.educationStage.findUnique({
    where: { id: input.educationStageId },
    select: { status: true },
  });

  if (!educationStage) {
    throw new NotFoundException('Education stage not found');
  }

  if (input.status === 'ACTIVE' && educationStage.status !== 'ACTIVE') {
    throw new ConflictException('An active record requires an active education stage');
  }

  return {
    academicAuthorityId: input.academicAuthorityId,
    educationStageId: input.educationStageId,
  };
}

@Injectable()
export class AcademicProgramService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async list(query: AcademicProgramQueryDto) {
    const search = query.search?.trim();

    const where: Prisma.AcademicProgramWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.academicAuthorityId ? { academicAuthorityId: query.academicAuthorityId } : {}),
      ...(query.educationStageId ? { educationStageId: query.educationStageId } : {}),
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
        const total = await tx.academicProgram.count({ where });

        const items = await tx.academicProgram.findMany({
          where,
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          orderBy: [{ name: 'asc' }, { id: 'asc' }],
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
    const record = await this.prisma.academicProgram.findUnique({
      where: { id },
      select: SELECT,
    });

    if (!record) {
      throw new NotFoundException('Academic program not found');
    }

    return serialize(record);
  }

  async create(input: SaveAcademicProgramDto) {
    return withCatalogMutation(this.prisma, async (tx) => {
      const parents = await validateParents(tx, input);

      const record = await tx.academicProgram.create({
        data: {
          ...saveData(input),
          ...parents,
        },
        select: SELECT,
      });

      return serialize(record);
    });
  }

  async update(id: string, input: SaveAcademicProgramDto) {
    return withCatalogMutation(this.prisma, async (tx) => {
      const existing = await tx.academicProgram.findUnique({
        where: { id },
        select: SELECT,
      });

      if (!existing) {
        throw new NotFoundException('Academic program not found');
      }

      if (existing.academicAuthorityId !== input.academicAuthorityId) {
        throw new ConflictException('Academic authority cannot be changed after creation');
      }

      if (existing.educationStageId !== input.educationStageId) {
        throw new ConflictException('Education stage cannot be changed after creation');
      }

      await validateParents(tx, input);

      if (input.status !== 'ACTIVE') {
        assertUnreferenced(
          await tx.academicLevel.count({
            where: { academicProgramId: id, status: 'ACTIVE' },
          }),
          'Deactivate dependent levels first',
        );

        assertUnreferenced(
          await tx.academicSpecialization.count({
            where: { academicProgramId: id, status: 'ACTIVE' },
          }),
          'Deactivate dependent specializations first',
        );
      }

      const record = await tx.academicProgram.update({
        where: { id },
        data: saveData(input),
        select: SELECT,
      });

      return serialize(record);
    });
  }

  async remove(id: string): Promise<void> {
    await withCatalogMutation(this.prisma, async (tx) => {
      const record = await tx.academicProgram.findUnique({
        where: { id },
        select: SELECT,
      });

      if (!record) {
        throw new NotFoundException('Academic program not found');
      }

      assertUnreferenced(
        record._count.levels + record._count.specializations + record._count.translations,
        'This record has dependent academic records or translations',
      );

      await tx.academicProgram.delete({
        where: { id },
      });
    });
  }
}
