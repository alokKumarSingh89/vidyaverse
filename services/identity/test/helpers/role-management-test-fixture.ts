import { randomUUID } from 'node:crypto';

import {
  ClientType,
  RoleCode,
  SessionStatus,
  UserStatus,
} from '../../src/generated/prisma/enums.js';

import type { PrismaService } from '../../src/modules/database/prisma.service.js';

export interface RoleManagementTestUser {
  readonly userId: string;

  readonly deviceId: string;

  readonly sessionId: string;
}

export async function createRoleManagementTestUser(
  prisma: PrismaService,

  roleCode: RoleCode,
): Promise<RoleManagementTestUser> {
  const role = await prisma.role.findUniqueOrThrow({
    where: {
      code: roleCode,
    },

    select: {
      id: true,
    },
  });

  return prisma.$transaction(async (transaction) => {
    const user = await transaction.user.create({
      data: {
        email: `rbac-${randomUUID()}@example.test`,

        displayName: 'Role Management Test User',

        status: UserStatus.ACTIVE,

        emailVerifiedAt: new Date(),

        credential: {
          create: {
            passwordHash: 'integration-test-only',
          },
        },

        roles: {
          create: {
            roleId: role.id,
          },
        },
      },

      select: {
        id: true,
      },
    });

    const device = await transaction.device.create({
      data: {
        userId: user.id,

        clientId: randomUUID(),

        clientType: ClientType.WEB,

        displayName: 'Integration Test Device',
      },

      select: {
        id: true,
      },
    });

    const now = Date.now();

    const session = await transaction.session.create({
      data: {
        userId: user.id,

        deviceId: device.id,

        status: SessionStatus.ACTIVE,

        expiresAt: new Date(now + 60 * 60_000),

        absoluteExpiresAt: new Date(now + 24 * 60 * 60_000),
      },

      select: {
        id: true,
      },
    });

    return {
      userId: user.id,

      deviceId: device.id,

      sessionId: session.id,
    };
  });
}

export async function hasTestUserRole(
  prisma: PrismaService,

  userId: string,

  roleCode: RoleCode,
): Promise<boolean> {
  const count = await prisma.userRole.count({
    where: {
      userId,

      role: {
        code: roleCode,
      },
    },
  });

  return count === 1;
}

export async function grantTestRolePermissions(
  prisma: PrismaService,

  roleCode: RoleCode,

  permissionCodes: readonly string[],
): Promise<{
  roleId: string;
  addedPermissionIds: string[];
}> {
  return prisma.$transaction(async (transaction) => {
    const role = await transaction.role.findUniqueOrThrow({
      where: {
        code: roleCode,
      },

      select: {
        id: true,
      },
    });

    const addedPermissionIds: string[] = [];

    for (const code of permissionCodes) {
      const permission = await transaction.permission.findUniqueOrThrow({
        where: {
          code,
        },

        select: {
          id: true,
        },
      });

      const result = await transaction.rolePermission.createMany({
        data: [
          {
            roleId: role.id,

            permissionId: permission.id,
          },
        ],

        skipDuplicates: true,
      });

      if (result.count === 1) {
        addedPermissionIds.push(permission.id);
      }
    }

    return {
      roleId: role.id,

      addedPermissionIds,
    };
  });
}
