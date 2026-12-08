import { Inject, Injectable, NotFoundException } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { PrismaService } from '../../database/prisma.service.js';

import type {
  ConceptListQueryDto,
  CurriculumListQueryDto,
  CurriculumVersionListQueryDto,
} from '../dto/curriculum-query.dto.js';

import {
  createPaginatedResult,
  getPagination,
  type PaginationInput,
} from '../utils/pagination.util.js';

const READ_TRANSACTION_OPTIONS = {
  isolationLevel: 'RepeatableRead',
  maxWait: 5000,
  timeout: 10000,
} as const;

@Injectable()
export class CurriculumQueryService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async listCurricula(query: CurriculumListQueryDto) {
    const pagination = getPagination(query);

    const where: Prisma.CurriculumWhereInput = {
      ...(query.status !== undefined ? { status: query.status } : {}),

      ...(query.programCourseId !== undefined ? { programCourseId: query.programCourseId } : {}),

      ...(query.search !== undefined
        ? {
            OR: [
              {
                name: {
                  contains: query.search,
                  mode: 'insensitive',
                },
              },
              {
                code: {
                  contains: query.search,
                  mode: 'insensitive',
                },
              },
            ],
          }
        : {}),
    };

    return this.prisma.$transaction(async (tx) => {
      const total = await tx.curriculum.count({
        where,
      });

      const items = await tx.curriculum.findMany({
        where,
        ...pagination,

        orderBy: [{ name: 'asc' }, { id: 'asc' }],

        select: {
          id: true,
          programCourseId: true,
          code: true,
          name: true,
          status: true,
          createdAt: true,
          updatedAt: true,

          _count: {
            select: {
              versions: true,
            },
          },
        },
      });

      return createPaginatedResult(items, total, query);
    }, READ_TRANSACTION_OPTIONS);
  }

  async listVersions(curriculumId: string, query: CurriculumVersionListQueryDto) {
    const pagination = getPagination(query);

    return this.prisma.$transaction(async (tx) => {
      const curriculum = await tx.curriculum.findUnique({
        where: { id: curriculumId },
        select: { id: true },
      });

      if (!curriculum) {
        throw new NotFoundException('Curriculum not found');
      }

      const where: Prisma.CurriculumVersionWhereInput = {
        curriculumId,

        ...(query.status !== undefined ? { status: query.status } : {}),
      };

      const total = await tx.curriculumVersion.count({
        where,
      });

      const items = await tx.curriculumVersion.findMany({
        where,
        ...pagination,

        orderBy: [{ version: 'desc' }, { id: 'asc' }],

        select: {
          id: true,
          curriculumId: true,
          version: true,
          title: true,
          status: true,
          defaultLocale: true,
          publishedAt: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      return createPaginatedResult(items, total, query);
    }, READ_TRANSACTION_OPTIONS);
  }

  async getVersion(versionId: string) {
    const version = await this.prisma.curriculumVersion.findUnique({
      where: { id: versionId },

      select: {
        id: true,
        curriculumId: true,
        version: true,
        title: true,
        description: true,
        status: true,
        changeSummary: true,
        defaultLocale: true,
        publishedAt: true,
        createdAt: true,
        updatedAt: true,

        curriculum: {
          select: {
            id: true,
            code: true,
            name: true,
            status: true,
            programCourseId: true,
          },
        },

        _count: {
          select: {
            units: true,
          },
        },
      },
    });

    if (!version) {
      throw new NotFoundException('Curriculum version not found');
    }

    return version;
  }

  async listUnits(versionId: string, query: PaginationInput) {
    const pagination = getPagination(query);

    return this.prisma.$transaction(async (tx) => {
      await this.requireVersion(tx, versionId);

      const where = {
        curriculumVersionId: versionId,
      };

      const total = await tx.curriculumUnit.count({
        where,
      });

      const items = await tx.curriculumUnit.findMany({
        where,
        ...pagination,

        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],

        select: {
          id: true,
          curriculumVersionId: true,
          parentUnitId: true,
          code: true,
          title: true,
          type: true,
          sortOrder: true,
          estimatedMinutes: true,

          _count: {
            select: {
              childUnits: true,
              concepts: true,
            },
          },
        },
      });

      return createPaginatedResult(items, total, query);
    }, READ_TRANSACTION_OPTIONS);
  }

  async listConcepts(versionId: string, query: ConceptListQueryDto) {
    const pagination = getPagination(query);

    return this.prisma.$transaction(async (tx) => {
      await this.requireVersion(tx, versionId);

      if (query.unitId !== undefined) {
        const unit = await tx.curriculumUnit.findFirst({
          where: {
            id: query.unitId,
            curriculumVersionId: versionId,
          },

          select: { id: true },
        });

        if (!unit) {
          throw new NotFoundException('Curriculum unit not found');
        }
      }

      const where: Prisma.LearningConceptWhereInput = {
        curriculumVersionId: versionId,

        ...(query.unitId !== undefined ? { curriculumUnitId: query.unitId } : {}),
      };

      const total = await tx.learningConcept.count({
        where,
      });

      const items = await tx.learningConcept.findMany({
        where,
        ...pagination,

        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],

        select: {
          id: true,
          curriculumVersionId: true,
          curriculumUnitId: true,
          code: true,
          title: true,
          type: true,
          difficulty: true,
          sortOrder: true,
          estimatedMinutes: true,

          _count: {
            select: {
              objectives: true,
              experiences: true,
              prerequisites: true,
            },
          },
        },
      });

      return createPaginatedResult(items, total, query);
    }, READ_TRANSACTION_OPTIONS);
  }

  async getConcept(versionId: string, conceptId: string) {
    const concept = await this.prisma.learningConcept.findFirst({
      where: {
        id: conceptId,
        curriculumVersionId: versionId,
      },

      select: {
        id: true,
        curriculumVersionId: true,
        curriculumUnitId: true,
        code: true,
        title: true,
        description: true,
        type: true,
        difficulty: true,
        sortOrder: true,
        estimatedMinutes: true,

        curriculumUnit: {
          select: {
            id: true,
            title: true,
            code: true,
          },
        },

        _count: {
          select: {
            objectives: true,
            experiences: true,
            prerequisites: true,
            translations: true,
          },
        },
      },
    });

    if (!concept) {
      throw new NotFoundException('Learning concept not found');
    }

    return concept;
  }

  private async requireVersion(tx: Prisma.TransactionClient, versionId: string): Promise<void> {
    const version = await tx.curriculumVersion.findUnique({
      where: { id: versionId },
      select: { id: true },
    });

    if (!version) {
      throw new NotFoundException('Curriculum version not found');
    }
  }
}
