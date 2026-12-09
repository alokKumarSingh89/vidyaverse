import 'reflect-metadata';

import { randomUUID } from 'node:crypto';

import { Test } from '@nestjs/testing';

import type { TestingModule } from '@nestjs/testing';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { Prisma } from '../src/generated/prisma/client.js';

import { RoleCode, UserStatus } from '../src/generated/prisma/enums.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { IDENTITY_PERMISSION } from '../src/modules/authorization/constants/permission.constants.js';

import { acquireRoleManagementLock } from '../src/modules/authorization/utils/authorization-lock.util.js';

import { buildAdminUserVisibilityFilter } from '../src/modules/user-administration/utils/admin-user-visibility.util.js';

import { seedAuthorization } from '../prisma/seed/authorization.seed.js';

const P = IDENTITY_PERMISSION;

const R = RoleCode;

class RollbackTestTransaction extends Error {}

describe('Administrative user visibility integration', () => {
  let module: TestingModule;

  let prisma: PrismaService;

  beforeAll(async () => {
    const databaseUrl = new URL(process.env.DATABASE_URL ?? '');

    if (
      process.env.NODE_ENV !== 'test' ||
      !['localhost', '127.0.0.1'].includes(databaseUrl.hostname) ||
      databaseUrl.pathname !== '/identity_test_db' ||
      process.env.OUTBOX_WORKER_ENABLED !== 'false'
    ) {
      throw new Error('Visibility tests require an isolated test environment');
    }

    const { AppModule } = await import('../src/app.module.js');

    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    await module.init();

    prisma = module.get(PrismaService);

    await seedAuthorization(prisma);
  });

  afterAll(async () => {
    await module?.close();
  });

  async function withRollback(
    callback: (transaction: Prisma.TransactionClient) => Promise<void>,
  ): Promise<void> {
    try {
      await prisma.$transaction(
        async (transaction) => {
          await acquireRoleManagementLock(transaction);

          await callback(transaction);

          throw new RollbackTestTransaction();
        },
        {
          maxWait: 5000,
          timeout: 10000,
        },
      );
    } catch (error) {
      if (!(error instanceof RollbackTestTransaction)) {
        throw error;
      }
    }
  }

  async function configureRolePermissions(
    transaction: Prisma.TransactionClient,
    roleCode: RoleCode,
    permissionCodes: readonly string[],
  ): Promise<void> {
    const role = await transaction.role.findUniqueOrThrow({
      where: {
        code: roleCode,
      },
    });

    const permissions = await transaction.permission.findMany({
      where: {
        code: {
          in: [...permissionCodes],
        },
      },
    });

    expect(permissions).toHaveLength(permissionCodes.length);

    await transaction.rolePermission.deleteMany({
      where: {
        roleId: role.id,
      },
    });

    if (permissions.length > 0) {
      await transaction.rolePermission.createMany({
        data: permissions.map((permission) => ({
          roleId: role.id,
          permissionId: permission.id,
        })),
      });
    }
  }

  async function createUser(
    transaction: Prisma.TransactionClient,
    roles: readonly RoleCode[],
  ): Promise<string> {
    const user = await transaction.user.create({
      data: {
        email: `visibility-${randomUUID()}@example.test`,
        displayName: 'Visibility Integration Test',
        status: UserStatus.ACTIVE,
        emailVerifiedAt: new Date(),
      },
    });

    for (const code of roles) {
      const role = await transaction.role.findUniqueOrThrow({
        where: { code },
      });

      await transaction.userRole.create({
        data: {
          userId: user.id,
          roleId: role.id,
        },
      });
    }

    return user.id;
  }

  async function createFixture(transaction: Prisma.TransactionClient) {
    await configureRolePermissions(transaction, R.STUDENT, [P.LEARNING_ACCESS]);

    await configureRolePermissions(transaction, R.CONTENT_MANAGER, [
      P.CURRICULUM_PUBLISH,
    ]);

    await configureRolePermissions(transaction, R.SUPPORT_AGENT, []);

    return {
      student: await createUser(transaction, [R.STUDENT]),

      contentManager: await createUser(transaction, [R.CONTENT_MANAGER]),

      mixedRoles: await createUser(transaction, [R.STUDENT, R.CONTENT_MANAGER]),

      supportAgent: await createUser(transaction, [R.SUPPORT_AGENT]),

      admin: await createUser(transaction, [R.ADMIN]),

      superAdmin: await createUser(transaction, [R.SUPER_ADMIN]),

      noRoles: await createUser(transaction, []),
    };
  }

  it('filters users with permissions outside actor authority', async () => {
    await withRollback(async (transaction) => {
      const fixture = await createFixture(transaction);

      const where: Prisma.UserWhereInput = {
        AND: [
          {
            id: {
              in: Object.values(fixture),
            },
          },
          buildAdminUserVisibilityFilter([R.ADMIN], [P.LEARNING_ACCESS]),
        ],
      };

      const users = await transaction.user.findMany({
        where,
        select: {
          id: true,
        },
      });

      expect(users.map((user) => user.id).sort()).toEqual(
        [fixture.student, fixture.supportAgent, fixture.noRoles].sort(),
      );
    });
  });

  it('excludes protected accounts from direct ID lookups', async () => {
    await withRollback(async (transaction) => {
      const fixture = await createFixture(transaction);

      const visibility = buildAdminUserVisibilityFilter(
        [R.ADMIN],
        [P.LEARNING_ACCESS],
      );

      for (const id of [
        fixture.contentManager,
        fixture.mixedRoles,
        fixture.admin,
        fixture.superAdmin,
      ]) {
        const user = await transaction.user.findFirst({
          where: {
            AND: [{ id }, visibility],
          },
          select: {
            id: true,
          },
        });

        expect(user).toBeNull();
      }
    });
  });

  it('applies visibility before pagination and counting', async () => {
    await withRollback(async (transaction) => {
      const fixture = await createFixture(transaction);

      const where: Prisma.UserWhereInput = {
        AND: [
          {
            id: {
              in: Object.values(fixture),
            },
          },
          buildAdminUserVisibilityFilter([R.ADMIN], [P.LEARNING_ACCESS]),
        ],
      };

      const total = await transaction.user.count({
        where,
      });

      const firstPage = await transaction.user.findMany({
        where,
        orderBy: {
          id: 'asc',
        },
        skip: 0,
        take: 2,
        select: {
          id: true,
        },
      });

      const secondPage = await transaction.user.findMany({
        where,
        orderBy: {
          id: 'asc',
        },
        skip: 2,
        take: 2,
        select: {
          id: true,
        },
      });

      expect(total).toBe(3);

      expect(firstPage).toHaveLength(2);

      expect(secondPage).toHaveLength(1);

      expect(
        new Set([
          ...firstPage.map((user) => user.id),
          ...secondPage.map((user) => user.id),
        ]).size,
      ).toBe(total);
    });
  });

  it('handles an empty actor permission collection', async () => {
    await withRollback(async (transaction) => {
      const fixture = await createFixture(transaction);

      const users = await transaction.user.findMany({
        where: {
          AND: [
            {
              id: {
                in: Object.values(fixture),
              },
            },
            buildAdminUserVisibilityFilter([R.ADMIN], []),
          ],
        },
        select: {
          id: true,
        },
      });

      expect(users.map((user) => user.id).sort()).toEqual(
        [fixture.student, fixture.supportAgent, fixture.noRoles].sort(),
      );
    });
  });

  it('preserves Super Admin visibility', async () => {
    await withRollback(async (transaction) => {
      const fixture = await createFixture(transaction);

      const users = await transaction.user.findMany({
        where: {
          AND: [
            {
              id: {
                in: Object.values(fixture),
              },
            },
            buildAdminUserVisibilityFilter([R.SUPER_ADMIN], []),
          ],
        },
        select: {
          id: true,
        },
      });

      expect(users.map((user) => user.id).sort()).toEqual(
        Object.values(fixture).sort(),
      );
    });
  });
});
