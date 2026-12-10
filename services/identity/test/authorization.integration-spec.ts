import 'reflect-metadata';

import { randomUUID } from 'node:crypto';

import { Test } from '@nestjs/testing';

import type { TestingModule } from '@nestjs/testing';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { RoleCode, UserStatus } from '../src/generated/prisma/enums.js';

import { PrismaService } from '../src/modules/database/prisma.service.js';

import { AuthorizationService } from '../src/modules/authorization/services/authorization.service.js';

import { AuthorizationCatalogService } from '../src/modules/authorization/services/authorization-catalog.service.js';

import { IDENTITY_PERMISSION } from '../src/modules/authorization/constants/permission.constants.js';

import { IDENTITY_PERMISSION_CATALOG } from '../src/modules/authorization/constants/permission-catalog.constants.js';

import { IDENTITY_ROLE_CATALOG } from '../src/modules/authorization/constants/role-catalog.constants.js';

import { seedAuthorization } from '../prisma/seed/authorization.seed.js';

describe('Authorization integration', () => {
  let module: TestingModule;

  let prisma: PrismaService;

  let authorization: AuthorizationService;

  let catalog: AuthorizationCatalogService;

  const createdUserIds: string[] = [];

  beforeAll(async () => {
    const databaseUrl = new URL(process.env.DATABASE_URL ?? '');

    if (
      process.env.NODE_ENV !== 'test' ||
      !['localhost', '127.0.0.1'].includes(databaseUrl.hostname) ||
      databaseUrl.pathname !== '/identity_test_db' ||
      process.env.OUTBOX_WORKER_ENABLED !== 'false'
    ) {
      throw new Error(
        'Authorization integration requires an isolated test environment',
      );
    }

    const { AppModule } = await import('../src/app.module.js');

    module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    await module.init();

    prisma = module.get(PrismaService);

    authorization = module.get(AuthorizationService);

    catalog = module.get(AuthorizationCatalogService);

    await seedAuthorization(prisma);
  });

  afterEach(async () => {
    if (prisma && createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: {
          id: {
            in: createdUserIds,
          },
        },
      });

      createdUserIds.length = 0;
    }
  });

  afterAll(async () => {
    await module?.close();
  });

  async function assignRole(userId: string, code: RoleCode) {
    const role = await prisma.role.findUniqueOrThrow({
      where: {
        code,
      },
    });

    await prisma.userRole.upsert({
      where: {
        userId_roleId: {
          userId,
          roleId: role.id,
        },
      },

      update: {},

      create: {
        userId,
        roleId: role.id,
      },
    });

    return role;
  }

  async function createUser(roles: readonly RoleCode[] = []) {
    const user = await prisma.user.create({
      data: {
        email: `authorization-${randomUUID()}@example.test`,

        displayName: 'Authorization Test User',

        status: UserStatus.ACTIVE,

        emailVerifiedAt: new Date(),
      },
    });

    createdUserIds.push(user.id);

    for (const role of roles) {
      await assignRole(user.id, role);
    }

    return user;
  }

  async function getRolePermissions(code: RoleCode): Promise<string[]> {
    const role = await prisma.role.findUniqueOrThrow({
      where: {
        code,
      },

      include: {
        permissions: {
          include: {
            permission: true,
          },
        },
      },
    });

    return role.permissions
      .map((assignment) => assignment.permission.code)
      .sort();
  }

  describe('Authorization seed', () => {
    it.each(Object.values(RoleCode))('creates role %s', async (code) => {
      const role = await prisma.role.findUnique({
        where: {
          code,
        },
      });

      expect(role).not.toBeNull();
    });

    it.each(IDENTITY_PERMISSION_CATALOG)(
      'creates permission $code',
      async (definition) => {
        const permission = await prisma.permission.findUnique({
          where: {
            code: definition.code,
          },
        });

        expect(permission).not.toBeNull();

        expect(permission?.name).toBe(definition.name);
      },
    );

    it('ensures Super Admin retains mandatory default grants', async () => {
      const definition = IDENTITY_ROLE_CATALOG.find(
        (role) => role.code === RoleCode.SUPER_ADMIN,
      );

      expect(definition).toBeDefined();

      if (!definition) {
        throw new Error('Super Admin role definition is missing');
      }

      const permissions = await getRolePermissions(RoleCode.SUPER_ADMIN);

      expect(permissions).toEqual(
        expect.arrayContaining([...definition.permissions]),
      );
    });

    it('preserves existing stakeholder grants when seeded again', async () => {
      const stakeholderRoles = IDENTITY_ROLE_CATALOG.filter(
        (definition) => definition.code !== RoleCode.SUPER_ADMIN,
      );

      const before = await Promise.all(
        stakeholderRoles.map(async (definition) => ({
          code: definition.code,
          permissions: await getRolePermissions(definition.code),
        })),
      );

      await seedAuthorization(prisma);

      const after = await Promise.all(
        stakeholderRoles.map(async (definition) => ({
          code: definition.code,
          permissions: await getRolePermissions(definition.code),
        })),
      );

      expect(after).toEqual(before);
    });

    it.each([
      IDENTITY_PERMISSION.GUARDIAN_CHILDREN_CREATE,
      IDENTITY_PERMISSION.GUARDIAN_CHILDREN_UPDATE,
      IDENTITY_PERMISSION.GUARDIAN_CHILDREN_DELETE,
      IDENTITY_PERMISSION.GUARDIAN_CHILDREN_RESTORE,
      IDENTITY_PERMISSION.GUARDIAN_CHILDREN_DELETED_LIST,
      IDENTITY_PERMISSION.GUARDIAN_CONSENT_READ,
      IDENTITY_PERMISSION.GUARDIAN_CONSENT_DECLARE,
      IDENTITY_PERMISSION.GUARDIAN_CONSENT_WITHDRAW,
      IDENTITY_PERMISSION.GUARDIAN_AUDIT_READ,
    ])('registers guardian permission %s for delegation', async (code) => {
      const permission = await prisma.permission.findUnique({
        where: { code },
      });

      expect(permission).not.toBeNull();
      expect(permission?.code).toBe(code);
    });

    it('defines all independent guardian permissions for new Parent roles', () => {
      const definition = IDENTITY_ROLE_CATALOG.find(
        (role) => role.code === RoleCode.PARENT,
      );

      expect(definition?.permissions).toEqual([
        IDENTITY_PERMISSION.PROFILE_READ_SELF,
        IDENTITY_PERMISSION.PROFILE_UPDATE_SELF,
        IDENTITY_PERMISSION.GUARDIAN_CHILDREN_READ,
        IDENTITY_PERMISSION.GUARDIAN_CHILDREN_MANAGE,
        IDENTITY_PERMISSION.GUARDIAN_CHILDREN_CREATE,
        IDENTITY_PERMISSION.GUARDIAN_CHILDREN_UPDATE,
        IDENTITY_PERMISSION.GUARDIAN_CHILDREN_DELETE,
        IDENTITY_PERMISSION.GUARDIAN_CHILDREN_RESTORE,
        IDENTITY_PERMISSION.GUARDIAN_CHILDREN_DELETED_LIST,
        IDENTITY_PERMISSION.GUARDIAN_CONSENT_READ,
        IDENTITY_PERMISSION.GUARDIAN_CONSENT_DECLARE,
        IDENTITY_PERMISSION.GUARDIAN_CONSENT_WITHDRAW,
        IDENTITY_PERMISSION.GUARDIAN_AUDIT_READ,
      ]);
    });

    it('assigns learning access to students', async () => {
      const permissions = await getRolePermissions(RoleCode.STUDENT);

      expect(permissions).toContain(IDENTITY_PERMISSION.LEARNING_ACCESS);

      expect(permissions).not.toContain(
        IDENTITY_PERMISSION.GUARDIAN_CHILDREN_MANAGE,
      );
    });

    it('assigns guardian permissions to parents', async () => {
      const permissions = await getRolePermissions(RoleCode.PARENT);

      expect(permissions).toContain(IDENTITY_PERMISSION.GUARDIAN_CHILDREN_READ);

      expect(permissions).toContain(
        IDENTITY_PERMISSION.GUARDIAN_CHILDREN_MANAGE,
      );
    });

    it('does not duplicate records when seeded again', async () => {
      const before = {
        roles: await prisma.role.count(),

        permissions: await prisma.permission.count(),

        mappings: await prisma.rolePermission.count(),
      };

      await seedAuthorization(prisma);

      const after = {
        roles: await prisma.role.count(),

        permissions: await prisma.permission.count(),

        mappings: await prisma.rolePermission.count(),
      };

      expect(after).toEqual(before);
    });
  });

  describe('Effective authorization', () => {
    it('returns empty authorization for a user without roles', async () => {
      const user = await createUser();

      await expect(authorization.resolve(user.id)).resolves.toEqual({
        userId: user.id,

        roles: [],

        permissions: [],
      });
    });

    it('resolves student authorization', async () => {
      const user = await createUser([RoleCode.STUDENT]);

      const result = await authorization.resolve(user.id);

      expect(result.userId).toBe(user.id);

      expect(result.roles).toEqual([RoleCode.STUDENT]);

      expect(result.permissions).toContain(IDENTITY_PERMISSION.LEARNING_ACCESS);

      expect(result.permissions).not.toContain(IDENTITY_PERMISSION.ROLE_ASSIGN);
    });

    it('resolves parent authorization', async () => {
      const user = await createUser([RoleCode.PARENT]);

      const result = await authorization.resolve(user.id);

      expect(result.roles).toEqual([RoleCode.PARENT]);

      expect(result.permissions).toContain(
        IDENTITY_PERMISSION.GUARDIAN_CHILDREN_READ,
      );
    });

    it('combines permissions from multiple roles', async () => {
      const user = await createUser([RoleCode.STUDENT, RoleCode.PARENT]);

      const result = await authorization.resolve(user.id);

      expect(result.roles).toEqual(
        expect.arrayContaining([RoleCode.STUDENT, RoleCode.PARENT]),
      );

      expect(result.permissions).toEqual(
        expect.arrayContaining([
          IDENTITY_PERMISSION.LEARNING_ACCESS,
          IDENTITY_PERMISSION.GUARDIAN_CHILDREN_READ,
          IDENTITY_PERMISSION.PROFILE_READ_SELF,
        ]),
      );
    });

    it('deduplicates permissions shared by multiple roles', async () => {
      const user = await createUser([RoleCode.STUDENT, RoleCode.PARENT]);

      const result = await authorization.resolve(user.id);

      expect(
        result.permissions.filter(
          (permission) => permission === IDENTITY_PERMISSION.PROFILE_READ_SELF,
        ),
      ).toHaveLength(1);

      expect(new Set(result.permissions).size).toBe(result.permissions.length);
    });

    it('resolves roles in deterministic order', async () => {
      const user = await createUser([
        RoleCode.STUDENT,
        RoleCode.PARENT,
        RoleCode.ADMIN,
      ]);

      const result = await authorization.resolve(user.id);

      expect(result.roles).toEqual([...result.roles].sort());
    });

    it('resolves permissions in deterministic order', async () => {
      const user = await createUser([RoleCode.STUDENT, RoleCode.PARENT]);

      const result = await authorization.resolve(user.id);

      expect(result.permissions).toEqual([...result.permissions].sort());
    });

    it('observes newly assigned roles', async () => {
      const user = await createUser();

      const before = await authorization.resolve(user.id);

      expect(before.roles).toEqual([]);

      await assignRole(user.id, RoleCode.STUDENT);

      const after = await authorization.resolve(user.id);

      expect(after.roles).toContain(RoleCode.STUDENT);
    });

    it('observes revoked roles without caching', async () => {
      const user = await createUser([RoleCode.ADMIN]);

      const before = await authorization.resolve(user.id);

      expect(before.permissions).toContain(IDENTITY_PERMISSION.ROLE_READ);

      await prisma.userRole.deleteMany({
        where: {
          userId: user.id,
        },
      });

      const after = await authorization.resolve(user.id);

      expect(after.roles).toEqual([]);

      expect(after.permissions).toEqual([]);
    });

    it('preserves permissions from remaining roles', async () => {
      const user = await createUser([RoleCode.STUDENT, RoleCode.PARENT]);

      const student = await prisma.role.findUniqueOrThrow({
        where: {
          code: RoleCode.STUDENT,
        },
      });

      await prisma.userRole.deleteMany({
        where: {
          userId: user.id,

          roleId: student.id,
        },
      });

      const result = await authorization.resolve(user.id);

      expect(result.roles).toEqual([RoleCode.PARENT]);

      expect(result.permissions).not.toContain(
        IDENTITY_PERMISSION.LEARNING_ACCESS,
      );

      expect(result.permissions).toContain(
        IDENTITY_PERMISSION.PROFILE_READ_SELF,
      );
    });

    it('isolates authorization between users', async () => {
      const student = await createUser([RoleCode.STUDENT]);

      const administrator = await createUser([RoleCode.ADMIN]);

      const studentResult = await authorization.resolve(student.id);

      const administratorResult = await authorization.resolve(administrator.id);

      expect(studentResult.roles).not.toContain(RoleCode.ADMIN);

      expect(studentResult.permissions).not.toContain(
        IDENTITY_PERMISSION.ROLE_READ,
      );

      expect(administratorResult.permissions).toContain(
        IDENTITY_PERMISSION.ROLE_READ,
      );
    });
  });

  describe('Authorization catalog', () => {
    it('lists all registered roles', async () => {
      const result = await catalog.listRoles();

      expect(result.items.map((role) => role.code)).toEqual(
        expect.arrayContaining(Object.values(RoleCode)),
      );
    });

    it('lists all registered permissions', async () => {
      const result = await catalog.listPermissions();

      expect(result.items.map((permission) => permission.code)).toEqual(
        expect.arrayContaining(Object.values(IDENTITY_PERMISSION)),
      );
    });

    it('returns a role with its effective permission mappings', async () => {
      const result = await catalog.getRole(RoleCode.ADMIN);

      expect(result.code).toBe(RoleCode.ADMIN);

      expect(result.permissions.map((permission) => permission.code)).toContain(
        IDENTITY_PERMISSION.ROLE_READ,
      );
    });

    it('returns only allowlisted role properties', async () => {
      const result = await catalog.getRole(RoleCode.STUDENT);

      expect(Object.keys(result).sort()).toEqual([
        'code',
        'description',
        'id',
        'name',
        'permissions',
      ]);
    });

    it('returns only allowlisted permission properties', async () => {
      const result = await catalog.listPermissions();

      expect(result.items.length).toBeGreaterThan(0);

      for (const permission of result.items) {
        expect(Object.keys(permission).sort()).toEqual([
          'code',
          'description',
          'id',
          'name',
        ]);
      }
    });
  });
});
