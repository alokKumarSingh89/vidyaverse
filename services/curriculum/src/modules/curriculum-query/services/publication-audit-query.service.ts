import { Inject, Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service.js';

import {
  createPaginatedResult,
  getPagination,
  type PaginationInput,
} from '../utils/pagination.util.js';

@Injectable()
export class PublicationAuditQueryService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async list(versionId: string, query: PaginationInput) {
    const pagination = getPagination(query);

    return this.prisma.$transaction(
      async (tx) => {
        const version = await tx.curriculumVersion.findUnique({
          where: { id: versionId },
          select: { id: true },
        });

        if (!version) {
          throw new NotFoundException('Curriculum version not found');
        }

        const where = {
          curriculumVersionId: versionId,
        };

        const total = await tx.curriculumPublicationAuditEvent.count({
          where,
        });

        const items = await tx.curriculumPublicationAuditEvent.findMany({
          where,
          ...pagination,

          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],

          select: {
            id: true,
            operationId: true,
            curriculumVersionId: true,
            actorUserId: true,
            previousStatus: true,
            resultingStatus: true,
            createdAt: true,
          },
        });

        return createPaginatedResult(items, total, query);
      },
      {
        isolationLevel: 'RepeatableRead',
        maxWait: 5000,
        timeout: 10000,
      },
    );
  }
}
