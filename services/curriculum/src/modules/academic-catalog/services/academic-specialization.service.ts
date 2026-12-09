import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../database/prisma.service.js';

import type {
  AcademicSpecializationQueryDto,
  SaveAcademicSpecializationDto,
} from '../dto/academic-specialization.dto.js';

import {
  assertUnreferenced,
  catalogPagination,
  withCatalogMutation,
} from '../utils/catalog-transaction.util.js';

const SELECT = {
  id: true,
  academicProgramId: true,
  code: true,
  name: true,
  description: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  academicProgram: {
    select: {
      id: true,
      code: true,
      name: true,
      status: true,
    },
  },
  _count: {
    select: {
      programCourses: true,
    },
  },
} as const satisfies Prisma.AcademicSpecializationSelect;

type RecordType = Prisma.AcademicSpecializationGetPayload<{
  select: typeof SELECT;
}>;

function serialize(record: RecordType) {
  const { _count, ...value } = record;

  return {
    ...value,
    programCourseCount: _count.programCourses,
  };
}

function saveData(input: SaveAcademicSpecializationDto) {
  return {
    code: input.code,
    name: input.name,
    description: input.description ?? null,
    status: input.status,
  };
}

async function validateParent(
  tx: Prisma.TransactionClient,
  input: SaveAcademicSpecializationDto,
): Promise<void> {
  const parent = await tx.academicProgram.findUnique({
    where: { id: input.academicProgramId },
    select: { status: true },
  });

  if (!parent) {
    throw new NotFoundException('Academic program not found');
  }

  if (input.status === 'ACTIVE' && parent.status !== 'ACTIVE') {
    throw new ConflictException('An active record requires an active parent');
  }
}

@Injectable()
export class AcademicSpecializationService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async list(query: AcademicSpecializationQueryDto) {
    const search = query.search?.trim();

    const where: Prisma.AcademicSpecializationWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.academicProgramId ? { academicProgramId: query.academicProgramId } : {}),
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
        const total = await tx.academicSpecialization.count({ where });

        const items = await tx.academicSpecialization.findMany({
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
    const record = await this.prisma.academicSpecialization.findUnique({
      where: { id },
      select: SELECT,
    });

    if (!record) {
      throw new NotFoundException('Academic specialization not found');
    }

    return serialize(record);
  }

  async create(input: SaveAcademicSpecializationDto) {
    return withCatalogMutation(this.prisma, async (tx) => {
      await validateParent(tx, input);

      const record = await tx.academicSpecialization.create({
        data: {
          ...saveData(input),
          academicProgramId: input.academicProgramId,
        },
        select: SELECT,
      });

      return serialize(record);
    });
  }

  async update(id: string, input: SaveAcademicSpecializationDto) {
    return withCatalogMutation(this.prisma, async (tx) => {
      const existing = await tx.academicSpecialization.findUnique({
        where: { id },
        select: { academicProgramId: true },
      });

      if (!existing) {
        throw new NotFoundException('Academic specialization not found');
      }

      if (existing.academicProgramId !== input.academicProgramId) {
        throw new ConflictException('The parent cannot be changed after creation');
      }

      await validateParent(tx, input);

      if (input.status !== 'ACTIVE') {
        const activeCourses = await tx.programCourse.count({
          where: {
            academicSpecializationId: id,
            status: 'ACTIVE',
          },
        });

        assertUnreferenced(activeCourses, 'Deactivate dependent program courses first');
      }

      const record = await tx.academicSpecialization.update({
        where: { id },
        data: saveData(input),
        select: SELECT,
      });

      return serialize(record);
    });
  }

  async remove(id: string): Promise<void> {
    await withCatalogMutation(this.prisma, async (tx) => {
      const record = await tx.academicSpecialization.findUnique({
        where: { id },
        select: SELECT,
      });

      if (!record) {
        throw new NotFoundException('Academic specialization not found');
      }

      assertUnreferenced(
        record._count.programCourses,
        'This record has dependent courses or translations',
      );

      await tx.academicSpecialization.delete({ where: { id } });
    });
  }
}
