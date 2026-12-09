import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../database/prisma.service.js';

import type { SubjectQueryDto, SaveSubjectDto } from '../dto/subject.dto.js';

import {
  assertUnreferenced,
  catalogPagination,
  withCatalogMutation,
} from '../utils/catalog-transaction.util.js';

const SELECT = {
  id: true,
  academicAuthorityId: true,
  code: true,
  name: true,
  description: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  academicAuthority: {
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
      translations: true,
    },
  },
} as const satisfies Prisma.SubjectSelect;

type RecordType = Prisma.SubjectGetPayload<{
  select: typeof SELECT;
}>;

function serialize(record: RecordType) {
  const { _count, ...value } = record;

  return {
    ...value,
    programCourseCount: _count.programCourses,
    translationCount: _count.translations,
  };
}

function saveData(input: SaveSubjectDto) {
  return {
    code: input.code,
    name: input.name,
    description: input.description ?? null,
    status: input.status,
  };
}

async function validateParent(tx: Prisma.TransactionClient, input: SaveSubjectDto): Promise<void> {
  const parent = await tx.academicAuthority.findUnique({
    where: { id: input.academicAuthorityId },
    select: { status: true },
  });

  if (!parent) {
    throw new NotFoundException('Academic authority not found');
  }

  if (input.status === 'ACTIVE' && parent.status !== 'ACTIVE') {
    throw new ConflictException('An active record requires an active parent');
  }
}

@Injectable()
export class SubjectService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async list(query: SubjectQueryDto) {
    const search = query.search?.trim();

    const where: Prisma.SubjectWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.academicAuthorityId ? { academicAuthorityId: query.academicAuthorityId } : {}),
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
        const total = await tx.subject.count({ where });

        const items = await tx.subject.findMany({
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
    const record = await this.prisma.subject.findUnique({
      where: { id },
      select: SELECT,
    });

    if (!record) {
      throw new NotFoundException('Subject not found');
    }

    return serialize(record);
  }

  async create(input: SaveSubjectDto) {
    return withCatalogMutation(this.prisma, async (tx) => {
      await validateParent(tx, input);

      const record = await tx.subject.create({
        data: {
          ...saveData(input),
          academicAuthorityId: input.academicAuthorityId,
        },
        select: SELECT,
      });

      return serialize(record);
    });
  }

  async update(id: string, input: SaveSubjectDto) {
    return withCatalogMutation(this.prisma, async (tx) => {
      const existing = await tx.subject.findUnique({
        where: { id },
        select: { academicAuthorityId: true },
      });

      if (!existing) {
        throw new NotFoundException('Subject not found');
      }

      if (existing.academicAuthorityId !== input.academicAuthorityId) {
        throw new ConflictException('The parent cannot be changed after creation');
      }

      await validateParent(tx, input);

      if (input.status !== 'ACTIVE') {
        const activeCourses = await tx.programCourse.count({
          where: {
            subjectId: id,
            status: 'ACTIVE',
          },
        });

        assertUnreferenced(activeCourses, 'Deactivate dependent program courses first');
      }

      const record = await tx.subject.update({
        where: { id },
        data: saveData(input),
        select: SELECT,
      });

      return serialize(record);
    });
  }

  async remove(id: string): Promise<void> {
    await withCatalogMutation(this.prisma, async (tx) => {
      const record = await tx.subject.findUnique({
        where: { id },
        select: SELECT,
      });

      if (!record) {
        throw new NotFoundException('Subject not found');
      }

      assertUnreferenced(
        record._count.programCourses + record._count.translations,
        'This record has dependent courses or translations',
      );

      await tx.subject.delete({ where: { id } });
    });
  }
}
