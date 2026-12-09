import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import type { RoleCode } from '../../../generated/prisma/enums.js';

import { assertRegisteredPermissionCodes } from '../utils/role-permission-policy.util.js';

@Injectable()
export class RolePermissionRepository {
  async findRole(transaction: Prisma.TransactionClient, code: RoleCode) {
    const role = await transaction.role.findUnique({
      where: { code },

      select: {
        id: true,
        code: true,
        permissions: {
          select: {
            permission: {
              select: {
                id: true,
                code: true,
              },
            },
          },
        },
      },
    });

    if (!role) {
      throw new NotFoundException('Role not found');
    }

    return role;
  }

  async resolvePermissions(
    transaction: Prisma.TransactionClient,
    codes: readonly string[],
  ) {
    assertRegisteredPermissionCodes(codes);

    const permissions = await transaction.permission.findMany({
      where: {
        code: {
          in: [...codes],
        },
      },

      select: {
        id: true,
        code: true,
      },
    });

    if (permissions.length !== codes.length) {
      throw new BadRequestException(
        'One or more permissions are not registered',
      );
    }

    return permissions;
  }

  async grant(
    transaction: Prisma.TransactionClient,
    roleId: string,
    permissionIds: readonly string[],
  ): Promise<number> {
    if (permissionIds.length === 0) {
      return 0;
    }

    const result = await transaction.rolePermission.createMany({
      data: permissionIds.map((permissionId) => ({
        roleId,
        permissionId,
      })),
      skipDuplicates: true,
    });

    return result.count;
  }

  async revoke(
    transaction: Prisma.TransactionClient,
    roleId: string,
    permissionIds: readonly string[],
  ): Promise<number> {
    if (permissionIds.length === 0) {
      return 0;
    }

    const result = await transaction.rolePermission.deleteMany({
      where: {
        roleId,
        permissionId: {
          in: [...permissionIds],
        },
      },
    });

    return result.count;
  }
}
