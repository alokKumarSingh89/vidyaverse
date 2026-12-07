import type { PrismaClient } from '../../src/generated/prisma/client.js';

import { IDENTITY_PERMISSION_CATALOG } from '../../src/modules/authorization/constants/permission-catalog.constants.js';

import { IDENTITY_ROLE_CATALOG } from '../../src/modules/authorization/constants/role-catalog.constants.js';

import type { IdentityPermission } from '../../src/modules/authorization/constants/permission.constants.js';

export async function seedAuthorization(prisma: PrismaClient): Promise<void> {
  await prisma.$transaction(
    async (transaction) => {
      const permissionIds = new Map<IdentityPermission, string>();

      for (const permission of IDENTITY_PERMISSION_CATALOG) {
        const record = await transaction.permission.upsert({
          where: {
            code: permission.code,
          },

          update: {
            name: permission.name,
          },

          create: {
            code: permission.code,

            name: permission.name,
          },
        });

        permissionIds.set(
          permission.code,

          record.id,
        );
      }

      for (const definition of IDENTITY_ROLE_CATALOG) {
        const role = await transaction.role.upsert({
          where: {
            code: definition.code,
          },

          update: {
            name: definition.name,

            description: definition.description,
          },

          create: {
            code: definition.code,

            name: definition.name,

            description: definition.description,
          },
        });

        for (const code of definition.permissions) {
          const permissionId = permissionIds.get(code);

          if (!permissionId) {
            throw new Error(`Missing permission definition: ${code}`);
          }

          await transaction.rolePermission.upsert({
            where: {
              roleId_permissionId: {
                roleId: role.id,

                permissionId,
              },
            },

            update: {},

            create: {
              roleId: role.id,

              permissionId,
            },
          });
        }
      }
    },

    {
      maxWait: 5000,

      timeout: 30000,
    },
  );
}
