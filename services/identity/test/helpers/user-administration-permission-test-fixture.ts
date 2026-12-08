import type { PrismaClient } from '../../src/generated/prisma/client.js';

import { RoleCode } from '../../src/generated/prisma/enums.js';

import { IDENTITY_PERMISSION } from '../../src/modules/authorization/constants/permission.constants.js';

import { acquireRoleManagementLock } from '../../src/modules/authorization/utils/authorization-lock.util.js';

export function assertUserAdministrationTestEnvironment(): void {
  const databaseUrl = process.env.DATABASE_URL;

  if (process.env.NODE_ENV !== 'test' || !databaseUrl) {
    throw new Error('Unsafe test environment');
  }

  let url: URL;

  try {
    url = new URL(databaseUrl);
  } catch {
    throw new Error('Invalid test database URL');
  }

  if (!['postgres:', 'postgresql:'].includes(url.protocol)) {
    throw new Error('Unsafe test database protocol');
  }

  if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
    throw new Error('Unsafe test database hostname');
  }

  if (url.pathname !== '/identity_test_db') {
    throw new Error('Unsafe test database name');
  }

  if (url.hash) {
    throw new Error('Unexpected test database URL fragment');
  }

  const schemaValues = url.searchParams.getAll('schema');

  if (
    schemaValues.length > 1 ||
    (schemaValues.length === 1 && schemaValues[0] !== 'public')
  ) {
    throw new Error('Unsafe test database schema');
  }

  for (const key of url.searchParams.keys()) {
    if (key !== 'schema') {
      throw new Error('Unexpected test database connection parameter');
    }
  }
}

export async function enableTestUserAdministrationPermissions(
  prisma: PrismaClient,
): Promise<() => Promise<void>> {
  assertUserAdministrationTestEnvironment();

  const permissions = [
    IDENTITY_PERMISSION.USER_LIST,
    IDENTITY_PERMISSION.USER_READ,
    IDENTITY_PERMISSION.USER_SUSPEND,
    IDENTITY_PERMISSION.USER_REACTIVATE,
    IDENTITY_PERMISSION.SESSION_READ,
    IDENTITY_PERMISSION.SESSION_REVOKE,
  ];

  const added = await prisma.$transaction(
    async (transaction) => {
      await acquireRoleManagementLock(transaction);

      const mappings: {
        roleId: string;
        permissionId: string;
      }[] = [];

      for (const roleCode of [RoleCode.ADMIN, RoleCode.SUPER_ADMIN]) {
        const role = await transaction.role.findUniqueOrThrow({
          where: { code: roleCode },
          select: { id: true },
        });

        const rolePermissions =
          roleCode === RoleCode.SUPER_ADMIN
            ? [...permissions, IDENTITY_PERMISSION.AUDIT_READ]
            : permissions;

        for (const code of rolePermissions) {
          const permission = await transaction.permission.findUniqueOrThrow({
            where: { code },
            select: { id: true },
          });

          const mapping = {
            roleId: role.id,
            permissionId: permission.id,
          };

          const result = await transaction.rolePermission.createMany({
            data: [mapping],
            skipDuplicates: true,
          });

          if (result.count === 1) {
            mappings.push(mapping);
          }
        }
      }

      return mappings;
    },
    {
      maxWait: 5000,
      timeout: 10000,
    },
  );

  return async () => {
    assertUserAdministrationTestEnvironment();

    if (added.length === 0) {
      return;
    }

    await prisma.$transaction(
      async (transaction) => {
        await acquireRoleManagementLock(transaction);

        await transaction.rolePermission.deleteMany({
          where: {
            OR: added,
          },
        });
      },
      {
        maxWait: 5000,
        timeout: 10000,
      },
    );
  };
}
