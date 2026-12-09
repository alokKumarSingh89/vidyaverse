import { Injectable } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import {
  ADMIN_USER_DETAILS_SELECT,
  ADMIN_USER_SUMMARY_SELECT,
} from '../constants/admin-user-selection.constants.js';

import { DELETED_USER_SELECT } from '../constants/deleted-user-selection.constants.js';

import type {
  AdminUserDetails,
  AdminUserListQuery,
  AdminUserListResult,
} from '../types/user-administration.types.js';

import type { DeletedUserListResult } from '../types/deleted-user.types.js';

import { buildAdminUserFilter } from '../utils/admin-user-filter.util.js';

import { buildAdminUserVisibilityFilter } from '../utils/admin-user-visibility.util.js';

import {
  mapAdminUserDetails,
  mapAdminUserSummary,
} from '../utils/admin-user.mapper.js';

import { mapDeletedUser } from '../utils/deleted-user.mapper.js';

@Injectable()
export class UserAdministrationRepository {
  async list(
    transaction: Prisma.TransactionClient,
    query: AdminUserListQuery,
    actorRoles: readonly string[],
    actorPermissions?: readonly string[],
  ): Promise<AdminUserListResult> {
    const where = buildAdminUserFilter(query, actorRoles, actorPermissions);

    const records = await transaction.user.findMany({
      where,
      select: ADMIN_USER_SUMMARY_SELECT,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: query.offset,
      take: query.limit,
    });

    const total = await transaction.user.count({ where });

    return {
      items: records.map(mapAdminUserSummary),
      pagination: {
        limit: query.limit,
        offset: query.offset,
        total,
        hasMore: query.offset + records.length < total,
      },
    };
  }

  async listDeleted(
    transaction: Prisma.TransactionClient,
    query: AdminUserListQuery,
    actorRoles: readonly string[],
    actorPermissions?: readonly string[],
  ): Promise<DeletedUserListResult> {
    const where = buildAdminUserFilter(
      query,
      actorRoles,
      actorPermissions,
      'deleted',
    );

    const records = await transaction.user.findMany({
      where,
      select: DELETED_USER_SELECT,
      orderBy: [{ deletedAt: 'desc' }, { id: 'desc' }],
      skip: query.offset,
      take: query.limit,
    });

    const total = await transaction.user.count({ where });

    return {
      items: records.map(mapDeletedUser),
      pagination: {
        limit: query.limit,
        offset: query.offset,
        total,
        hasMore: query.offset + records.length < total,
      },
    };
  }

  async findById(
    transaction: Prisma.TransactionClient,
    targetUserId: string,
    actorRoles: readonly string[],
    actorPermissions?: readonly string[],
  ): Promise<AdminUserDetails | null> {
    const visibility = buildAdminUserVisibilityFilter(
      actorRoles,
      actorPermissions,
    );

    const record = await transaction.user.findFirst({
      where: {
        AND: [
          {
            id: targetUserId,
            deletedAt: null,
          },
          visibility,
        ],
      },
      select: ADMIN_USER_DETAILS_SELECT,
    });

    return record ? mapAdminUserDetails(record) : null;
  }
}
