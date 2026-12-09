import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { PrismaService } from '../../database/prisma.service.js';

import type {
  AcademicAuthorityQueryDto,
  SaveAcademicAuthorityDto,
} from '../dto/academic-authority.dto.js';

import {
  assertUnreferenced,
  catalogPagination,
  withCatalogMutation,
} from '../utils/catalog-transaction.util.js';

const SELECT = {
  id: true,
  educationSystemId: true,
  code: true,
  name: true,
  shortName: true,
  type: true,
  website: true,
  description: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  educationSystem: {
    select: {
      id: true,
      code: true,
      name: true,
      status: true,
    },
  },
  _count: {
    select: {
      programs: true,
      subjects: true,
    },
  },
} as const satisfies Prisma.AcademicAuthoritySelect;

type RecordType = Prisma.AcademicAuthorityGetPayload<{
  select: typeof SELECT;
}>;

function serialize(record: RecordType) {
  const { _count, ...value } = record;

  return {
    ...value,
    programCount: _count.programs,
    subjectCount: _count.subjects,
  };
}

function saveData(input: SaveAcademicAuthorityDto) {
  return {
    code: input.code,
    name: input.name,
    shortName: input.shortName ?? null,
    type: input.type,
    website: input.website ?? null,
    description: input.description ?? null,
    status: input.status,
  };
}

async function validateParent(
  tx: Prisma.TransactionClient,
  input: SaveAcademicAuthorityDto,
): Promise<void> {
  const system = await tx.educationSystem.findUnique({
    where: { id: input.educationSystemId },
    select: { status: true },
  });

  if (!system) {
    throw new NotFoundException('Education system not found');
  }

  if (input.status === 'ACTIVE' && system.status !== 'ACTIVE') {
    throw new ConflictException('An active authority requires an active education system');
  }
}

@Injectable()
export class AcademicAuthorityService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async list(query: AcademicAuthorityQueryDto) {
    const search = query.search?.trim();

    const where: Prisma.AcademicAuthorityWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.type ? { type: query.type } : {}),
      ...(query.educationSystemId ? { educationSystemId: query.educationSystemId } : {}),
      ...(search
        ? {
            OR: [
              { code: { contains: search, mode: 'insensitive' } },
              { name: { contains: search, mode: 'insensitive' } },
              { shortName: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    return this.prisma.$transaction(
      async (tx) => {
        const total = await tx.academicAuthority.count({ where });

        const items = await tx.academicAuthority.findMany({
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
    const record = await this.prisma.academicAuthority.findUnique({
      where: { id },
      select: SELECT,
    });

    if (!record) {
      throw new NotFoundException('Academic authority not found');
    }

    return serialize(record);
  }

  async create(input: SaveAcademicAuthorityDto) {
    return withCatalogMutation(this.prisma, async (tx) => {
      await validateParent(tx, input);

      const record = await tx.academicAuthority.create({
        data: {
          ...saveData(input),
          educationSystemId: input.educationSystemId,
        },
        select: SELECT,
      });

      return serialize(record);
    });
  }

  async update(id: string, input: SaveAcademicAuthorityDto) {
    return withCatalogMutation(this.prisma, async (tx) => {
      const existing = await tx.academicAuthority.findUnique({
        where: { id },
        select: {
          educationSystemId: true,
        },
      });

      if (!existing) {
        throw new NotFoundException('Academic authority not found');
      }

      if (existing.educationSystemId !== input.educationSystemId) {
        throw new ConflictException('The education system cannot be changed after creation');
      }

      await validateParent(tx, input);

      if (input.status !== 'ACTIVE') {
        const programs = await tx.academicProgram.count({
          where: {
            academicAuthorityId: id,
            status: 'ACTIVE',
          },
        });

        const subjects = await tx.subject.count({
          where: {
            academicAuthorityId: id,
            status: 'ACTIVE',
          },
        });

        assertUnreferenced(programs + subjects, 'Deactivate dependent programs and subjects first');
      }

      const record = await tx.academicAuthority.update({
        where: { id },
        data: saveData(input),
        select: SELECT,
      });

      return serialize(record);
    });
  }

  async remove(id: string): Promise<void> {
    await withCatalogMutation(this.prisma, async (tx) => {
      const record = await tx.academicAuthority.findUnique({
        where: { id },
        select: {
          _count: {
            select: {
              programs: true,
              subjects: true,
            },
          },
        },
      });

      if (!record) {
        throw new NotFoundException('Academic authority not found');
      }

      assertUnreferenced(
        record._count.programs + record._count.subjects,
        'This academic authority is referenced by programs or subjects',
      );

      await tx.academicAuthority.delete({
        where: { id },
      });
    });
  }
}
