import { BadRequestException } from '@nestjs/common';

import { RoleCode, UserStatus } from '../../../generated/prisma/enums.js';

import type { Prisma } from '../../../generated/prisma/client.js';

import {
  USER_ADMINISTRATION_ERROR,
  USER_ADMINISTRATION_POLICY,
} from '../constants/user-administration.constants.js';

import type { AdminUserListQuery } from '../types/user-administration.types.js';

import { buildAdminUserVisibilityFilter } from './admin-user-visibility.util.js';

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

export function buildAdminUserFilter(
  query: AdminUserListQuery,
  actorRoles: readonly string[],
  actorPermissions?: readonly string[],
  scope: 'ordinary' | 'deleted' = 'ordinary',
): Prisma.UserWhereInput {
  const conditions: Prisma.UserWhereInput[] = [
    buildAdminUserVisibilityFilter(actorRoles, actorPermissions),
    {
      deletedAt: scope === 'deleted' ? { not: null } : null,
    },
  ];

  const { pagination, search } = USER_ADMINISTRATION_POLICY;

  if (
    !Number.isSafeInteger(query.limit) ||
    query.limit < 1 ||
    query.limit > pagination.maxLimit ||
    !Number.isSafeInteger(query.offset) ||
    query.offset < 0 ||
    query.offset > pagination.maxOffset
  ) {
    throw new BadRequestException(USER_ADMINISTRATION_ERROR.INVALID_PAGINATION);
  }

  if (query.status !== undefined) {
    if (!Object.values(UserStatus).includes(query.status)) {
      throw new BadRequestException(USER_ADMINISTRATION_ERROR.INVALID_STATUS);
    }

    conditions.push({
      status: query.status,
    });
  }

  if (query.role !== undefined) {
    if (!Object.values(RoleCode).includes(query.role)) {
      throw new BadRequestException(USER_ADMINISTRATION_ERROR.INVALID_ROLE);
    }

    conditions.push({
      roles: {
        some: {
          role: {
            code: query.role,
          },
        },
      },
    });
  }

  if (query.search !== undefined) {
    if (typeof query.search !== 'string') {
      throw new BadRequestException(USER_ADMINISTRATION_ERROR.INVALID_SEARCH);
    }

    const normalized = query.search.trim().normalize('NFC');

    const length = Array.from(normalized).length;

    if (
      length < search.minLength ||
      length > search.maxLength ||
      /[\u0000-\u001F\u007F-\u009F]/u.test(normalized) ||
      /[\uD800-\uDFFF]/u.test(normalized)
    ) {
      throw new BadRequestException(USER_ADMINISTRATION_ERROR.INVALID_SEARCH);
    }

    const escaped = escapeLikePattern(normalized);

    conditions.push({
      OR: [
        {
          email: {
            contains: escaped,
            mode: 'insensitive',
          },
        },
        {
          displayName: {
            contains: escaped,
            mode: 'insensitive',
          },
        },
      ],
    });
  }

  return {
    AND: conditions,
  };
}
