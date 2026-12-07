import { RoleCode } from '../../src/generated/prisma/enums.js';

import type { PrismaService } from '../../src/modules/database/prisma.service.js';

import { IDENTITY_PERMISSION } from '../../src/modules/authorization/constants/permission.constants.js';

interface TemporaryGrant {
  readonly roleId: string;

  readonly permissionId: string;
}

export async function enableTestAdministrativePermissions(
  prisma: PrismaService,
): Promise<() => Promise<void>> {
  if (process.env.NODE_ENV !== 'test' || !process.env.DATABASE_URL) {
    throw new Error('Test environment required');
  }

  const url = new URL(process.env.DATABASE_URL);

  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.pathname !== '/identity_test_db'
  ) {
    throw new Error('Unsafe test database configuration');
  }

  const policies = [
    {
      role: RoleCode.ADMIN,

      permissions: [
        IDENTITY_PERMISSION.ROLE_READ,
        IDENTITY_PERMISSION.ROLE_ASSIGN,
        IDENTITY_PERMISSION.ROLE_REVOKE,
      ],
    },
    {
      role: RoleCode.SUPER_ADMIN,

      permissions: [
        IDENTITY_PERMISSION.ROLE_READ,
        IDENTITY_PERMISSION.ROLE_ASSIGN,
        IDENTITY_PERMISSION.ROLE_REVOKE,
        IDENTITY_PERMISSION.AUDIT_READ,
      ],
    },
  ];

  const added = await prisma.$transaction(async (tx) => {
    const grants: TemporaryGrant[] = [];

    for (const policy of policies) {
      const role = await tx.role.findUniqueOrThrow({
        where: {
          code: policy.role,
        },

        select: {
          id: true,
        },
      });

      for (const code of policy.permissions) {
        const permission = await tx.permission.findUniqueOrThrow({
          where: {
            code,
          },

          select: {
            id: true,
          },
        });

        const result = await tx.rolePermission.createMany({
          data: [
            {
              roleId: role.id,

              permissionId: permission.id,
            },
          ],

          skipDuplicates: true,
        });

        if (result.count === 1) {
          grants.push({
            roleId: role.id,

            permissionId: permission.id,
          });
        }
      }
    }

    return grants;
  });

  return async () => {
    if (added.length === 0) {
      return;
    }

    await prisma.rolePermission.deleteMany({
      where: {
        OR: added.map((grant) => ({
          roleId: grant.roleId,

          permissionId: grant.permissionId,
        })),
      },
    });
  };
}
