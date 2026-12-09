import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { PrismaService } from '../../database/prisma.service.js';

import type {
  EducationSystemQueryDto,
  SaveEducationSystemDto,
} from '../dto/education-system.dto.js';

import { throwCatalogError } from '../utils/catalog-error.util.js';

const SYSTEM_SELECT = {
  id: true,
  code: true,
  name: true,
  countryCode: true,
  description: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      authorities: true,
    },
  },
} as const satisfies Prisma.EducationSystemSelect;

type SystemRecord = Prisma.EducationSystemGetPayload<{
  select: typeof SYSTEM_SELECT;
}>;

function serializeSystem(record: SystemRecord) {
  const { _count, ...system } = record;

  return {
    ...system,
    authorityCount: _count.authorities,
  };
}

function saveData(input: SaveEducationSystemDto) {
  return {
    code: input.code,
    name: input.name,
    countryCode: input.countryCode ?? null,
    description: input.description ?? null,
    status: input.status,
  };
}

@Injectable()
export class EducationSystemService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async list(query: EducationSystemQueryDto) {
    const search = query.search?.trim();
    const { page, limit } = query;

    const where: Prisma.EducationSystemWhereInput = {
      ...(query.status ? { status: query.status } : {}),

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
                name: {
                  contains: search,
                  mode: 'insensitive',
                },
              },
              {
                countryCode: {
                  contains: search,
                  mode: 'insensitive',
                },
              },
            ],
          }
        : {}),
    };

    return this.prisma.$transaction(
      async (tx) => {
        const total = await tx.educationSystem.count({ where });

        const records = await tx.educationSystem.findMany({
          where,
          skip: (page - 1) * limit,
          take: limit,
          orderBy: [{ name: 'asc' }, { id: 'asc' }],
          select: SYSTEM_SELECT,
        });

        return {
          items: records.map(serializeSystem),
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
            hasNext: page * limit < total,
            hasPrevious: page > 1,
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

  async get(id: string) {
    const record = await this.prisma.educationSystem.findUnique({
      where: { id },
      select: SYSTEM_SELECT,
    });

    if (!record) {
      throw new NotFoundException('Education system not found');
    }

    return serializeSystem(record);
  }

  async create(input: SaveEducationSystemDto) {
    try {
      const record = await this.prisma.educationSystem.create({
        data: saveData(input),
        select: SYSTEM_SELECT,
      });

      return serializeSystem(record);
    } catch (error) {
      throwCatalogError(error);
    }
  }

  async update(id: string, input: SaveEducationSystemDto) {
    try {
      const record = await this.prisma.educationSystem.update({
        where: { id },
        data: saveData(input),
        select: SYSTEM_SELECT,
      });

      return serializeSystem(record);
    } catch (error) {
      throwCatalogError(error);
    }
  }

  async remove(id: string): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        const record = await tx.educationSystem.findUnique({
          where: { id },
          select: {
            id: true,
            _count: {
              select: {
                authorities: true,
              },
            },
          },
        });

        if (!record) {
          throw new NotFoundException('Education system not found');
        }

        if (record._count.authorities > 0) {
          throw new ConflictException(
            'Remove dependent academic authorities before deleting this education system',
          );
        }

        await tx.educationSystem.delete({
          where: { id },
        });
      });
    } catch (error) {
      throwCatalogError(error);
    }
  }
}
