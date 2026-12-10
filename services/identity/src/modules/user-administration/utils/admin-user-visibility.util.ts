import { ForbiddenException } from '@nestjs/common';

import { RoleCode } from '../../../generated/prisma/enums.js';

import type { Prisma } from '../../../generated/prisma/client.js';

import { getManageablePermissionCodes } from '../../authorization/utils/effective-permission-policy.util.js';

import { USER_ADMINISTRATION_ERROR } from '../constants/user-administration.constants.js';

export function buildAdminUserVisibilityFilter(
  actorRoles: readonly string[],
  actorPermissions?: readonly string[],
): Prisma.UserWhereInput {
  if (actorRoles.includes(RoleCode.SUPER_ADMIN)) {
    return {
      childProfile: {
        is: null,
      },
    };
  }

  if (!actorRoles.includes(RoleCode.ADMIN)) {
    throw new ForbiddenException(USER_ADMINISTRATION_ERROR.FORBIDDEN);
  }

  if (actorPermissions === undefined) {
    throw new ForbiddenException(USER_ADMINISTRATION_ERROR.FORBIDDEN);
  }

  const allowedPermissions = getManageablePermissionCodes(actorPermissions);

  return {
    childProfile: {
      is: null,
    },
    roles: {
      none: {
        role: {
          OR: [
            {
              code: {
                in: [RoleCode.ADMIN, RoleCode.SUPER_ADMIN],
              },
            },
            {
              permissions: {
                some: {
                  permission: {
                    code: {
                      notIn: allowedPermissions,
                    },
                  },
                },
              },
            },
          ],
        },
      },
    },
  };
}
