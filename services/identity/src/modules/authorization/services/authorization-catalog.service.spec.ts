import { NotFoundException, ServiceUnavailableException } from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RoleCode } from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import { IDENTITY_PERMISSION } from '../constants/permission.constants.js';

import { AuthorizationCatalogService } from './authorization-catalog.service.js';

describe('AuthorizationCatalogService', () => {
  const prisma = {
    role: {
      findMany: vi.fn(),

      findUnique: vi.fn(),
    },

    permission: {
      findMany: vi.fn(),
    },
  };

  const roleRead = {
    id: 'permission-001',

    code: IDENTITY_PERMISSION.ROLE_READ,

    name: 'Read authorization roles',

    description: null,
  };

  const permissionRead = {
    id: 'permission-002',

    code: IDENTITY_PERMISSION.PERMISSION_READ,

    name: 'Read authorization permissions',

    description: null,
  };

  const admin = {
    id: 'role-001',

    code: RoleCode.ADMIN,

    name: 'Administrator',

    description: 'Platform administrator',

    permissions: [
      {
        permission: roleRead,
      },
      {
        permission: permissionRead,
      },
    ],
  };

  const student = {
    id: 'role-002',

    code: RoleCode.STUDENT,

    name: 'Student',

    description: null,

    permissions: [],
  };

  let service: AuthorizationCatalogService;

  beforeEach(() => {
    vi.resetAllMocks();

    prisma.role.findMany.mockResolvedValue([student, admin]);

    prisma.role.findUnique.mockResolvedValue(admin);

    prisma.permission.findMany.mockResolvedValue([permissionRead, roleRead]);

    service = new AuthorizationCatalogService(
      prisma as unknown as PrismaService,
    );
  });

  it('lists all roles', async () => {
    const result = await service.listRoles();

    expect(result.items).toHaveLength(2);
  });

  it('sorts roles by code', async () => {
    const result = await service.listRoles();

    expect(result.items.map((role) => role.code)).toEqual([
      RoleCode.ADMIN,

      RoleCode.STUDENT,
    ]);
  });

  it('returns assigned permissions without join objects', async () => {
    const result = await service.listRoles();

    expect(result.items[0].permissions).toEqual([permissionRead, roleRead]);
  });

  it('supports roles without permissions', async () => {
    const result = await service.listRoles();

    expect(result.items[1].permissions).toEqual([]);
  });

  it('does not expose role assignments or user records', async () => {
    await service.listRoles();

    const query = prisma.role.findMany.mock.calls[0][0];

    expect(query.select).not.toHaveProperty('users');

    expect(query.select).not.toHaveProperty('createdAt');

    expect(query.select).not.toHaveProperty('updatedAt');
  });

  it('supports an empty role catalog', async () => {
    prisma.role.findMany.mockResolvedValue([]);

    await expect(service.listRoles()).resolves.toEqual({
      items: [],
    });
  });

  it('retrieves a role by code', async () => {
    const result = await service.getRole(RoleCode.ADMIN);

    expect(result.code).toBe(RoleCode.ADMIN);

    expect(prisma.role.findUnique).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        where: {
          code: RoleCode.ADMIN,
        },
      }),
    );
  });

  it('returns 404 when a role is missing', async () => {
    prisma.role.findUnique.mockResolvedValue(null);

    await expect(service.getRole(RoleCode.ADMIN)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('lists registered permissions', async () => {
    await expect(service.listPermissions()).resolves.toEqual({
      items: [permissionRead, roleRead],
    });
  });

  it('requests deterministic permission ordering', async () => {
    await service.listPermissions();

    expect(prisma.permission.findMany).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        orderBy: {
          code: 'asc',
        },
      }),
    );
  });

  it('supports an empty permission catalog', async () => {
    prisma.permission.findMany.mockResolvedValue([]);

    await expect(service.listPermissions()).resolves.toEqual({
      items: [],
    });
  });

  it('fails closed when listing roles fails', async () => {
    prisma.role.findMany.mockRejectedValue(new Error('Database unavailable'));

    await expect(service.listRoles()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('fails closed when retrieving a role fails', async () => {
    prisma.role.findUnique.mockRejectedValue(new Error('Database unavailable'));

    await expect(service.getRole(RoleCode.ADMIN)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('fails closed when listing permissions fails', async () => {
    prisma.permission.findMany.mockRejectedValue(
      new Error('Database unavailable'),
    );

    await expect(service.listPermissions()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('does not expose database error details', async () => {
    prisma.role.findMany.mockRejectedValue(
      new Error('Sensitive connection details'),
    );

    await expect(service.listRoles()).rejects.toThrow(
      'Authorization temporarily unavailable',
    );
  });
});
