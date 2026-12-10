import {
  BadRequestException,
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { PrismaService } from '../../database/prisma.service.js';

import { buildSecurityAuditPrivacyFilter } from '../../authorization/utils/child-audit-privacy.util.js';

import {
  SECURITY_AUDIT_ERROR,
  SECURITY_AUDIT_POLICY,
} from '../constants/security-audit.constants.js';

import type { ListSecurityAuditDto } from '../dto/list-security-audit.dto.js';

import type { SecurityAuditPage } from '../types/security-audit-read.types.js';

import {
  decodeSecurityAuditCursor,
  encodeSecurityAuditCursor,
} from '../utils/security-audit-cursor.util.js';

@Injectable()
export class SecurityAuditReadService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
  ) {}

  async list(query: ListSecurityAuditDto): Promise<SecurityAuditPage> {
    const limit = query.limit ?? SECURITY_AUDIT_POLICY.defaultPageSize;

    if (
      !Number.isSafeInteger(limit) ||
      limit < 1 ||
      limit > SECURITY_AUDIT_POLICY.maximumPageSize
    ) {
      throw new BadRequestException('Invalid security audit page size');
    }

    const from = this.parseDate(query.from);

    const to = this.parseDate(query.to);

    if (from && to && from.getTime() >= to.getTime()) {
      throw new BadRequestException(SECURITY_AUDIT_ERROR.INVALID_DATE_RANGE);
    }

    const cursor =
      query.cursor !== undefined
        ? decodeSecurityAuditCursor(query.cursor)
        : undefined;

    const filters: Prisma.SecurityAuditEventWhereInput[] = [];

    if (query.action !== undefined) {
      filters.push({
        action: query.action,
      });
    }

    if (query.outcome !== undefined) {
      filters.push({
        outcome: query.outcome,
      });
    }

    if (query.actorType !== undefined) {
      filters.push({
        actorType: query.actorType,
      });
    }

    if (query.actorUserId !== undefined) {
      filters.push({
        actorUserId: query.actorUserId,
      });
    }

    if (query.targetUserId !== undefined) {
      filters.push({
        targetUserId: query.targetUserId,
      });
    }

    if (query.roleCode !== undefined) {
      filters.push({
        roleCode: query.roleCode,
      });
    }

    if (from) {
      filters.push({
        createdAt: {
          gte: from,
        },
      });
    }

    if (to) {
      filters.push({
        createdAt: {
          lt: to,
        },
      });
    }

    if (cursor) {
      filters.push({
        OR: [
          {
            createdAt: {
              lt: cursor.createdAt,
            },
          },
          {
            createdAt: cursor.createdAt,

            id: {
              lt: cursor.id,
            },
          },
        ],
      });
    }

    try {
      const protectedChildren = await this.prisma.childProfile.findMany({
        select: {
          userId: true,
        },
      });

      if (protectedChildren.length > 0) {
        filters.push(
          buildSecurityAuditPrivacyFilter(
            protectedChildren.map((child) => child.userId),
          ),
        );
      }

      const records = await this.prisma.securityAuditEvent.findMany({
        where: {
          AND: filters,
        },

        select: {
          id: true,
          action: true,
          outcome: true,
          actorType: true,
          actorUserId: true,
          actorSessionId: true,
          targetUserId: true,
          roleCode: true,
          createdAt: true,
        },

        orderBy: [
          {
            createdAt: 'desc',
          },
          {
            id: 'desc',
          },
        ],

        take: limit + 1,
      });

      const hasMore = records.length > limit;

      const items = records.slice(0, limit);

      const lastItem = items.at(-1);

      return {
        items,

        pagination: {
          limit,

          hasMore,

          nextCursor:
            hasMore && lastItem
              ? encodeSecurityAuditCursor({
                  id: lastItem.id,

                  createdAt: lastItem.createdAt,
                })
              : null,
        },
      };
    } catch {
      throw new ServiceUnavailableException(SECURITY_AUDIT_ERROR.UNAVAILABLE);
    }
  }

  private parseDate(value: string | undefined): Date | undefined {
    if (value === undefined) {
      return undefined;
    }

    // Require an explicit timezone for deterministic
    // filtering across environments.
    if (typeof value !== 'string' || !/T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value)) {
      throw new BadRequestException(SECURITY_AUDIT_ERROR.INVALID_DATE_RANGE);
    }

    const date = new Date(value);

    if (!Number.isFinite(date.getTime())) {
      throw new BadRequestException(SECURITY_AUDIT_ERROR.INVALID_DATE_RANGE);
    }

    return date;
  }
}
