import 'reflect-metadata';

import { NotFoundException } from '@nestjs/common';

import { Reflector } from '@nestjs/core';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RoleCode } from '../../../generated/prisma/enums.js';

import {
  AUTHORIZATION_METADATA,
  AUTHORIZATION_MATCH_MODE,
} from '../constants/authorization.constants.js';

import { IDENTITY_ROLE } from '../constants/role.constants.js';

import { IDENTITY_PERMISSION } from '../constants/permission.constants.js';

import type { AuthorizationCatalogService } from '../services/authorization-catalog.service.js';

import { AdminAuthorizationController } from './admin-authorization.controller.js';

describe('AdminAuthorizationController', () => {
  const catalog = {
    listRoles: vi.fn(),

    getRole: vi.fn(),

    listPermissions: vi.fn(),
  };

  const role = {
    id: 'role-001',

    code: RoleCode.ADMIN,

    name: 'Administrator',

    description: null,

    permissions: [],
  };

  const permission = {
    id: 'permission-001',

    code: IDENTITY_PERMISSION.ROLE_READ,

    name: 'Read authorization roles',

    description: null,
  };

  const reflector = new Reflector();

  let controller: AdminAuthorizationController;

  beforeEach(() => {
    vi.resetAllMocks();

    catalog.listRoles.mockResolvedValue({
      items: [role],
    });

    catalog.getRole.mockResolvedValue(role);

    catalog.listPermissions.mockResolvedValue({
      items: [permission],
    });

    controller = new AdminAuthorizationController(
      catalog as unknown as AuthorizationCatalogService,
    );
  });

  it('lists authorization roles', async () => {
    await expect(controller.listRoles()).resolves.toEqual({
      items: [role],
    });

    expect(catalog.listRoles).toHaveBeenCalledTimes(1);
  });

  it('retrieves a role by code', async () => {
    await expect(controller.getRole(RoleCode.ADMIN)).resolves.toEqual(role);

    expect(catalog.getRole).toHaveBeenCalledExactlyOnceWith(RoleCode.ADMIN);
  });

  it('lists authorization permissions', async () => {
    await expect(controller.listPermissions()).resolves.toEqual({
      items: [permission],
    });

    expect(catalog.listPermissions).toHaveBeenCalledTimes(1);
  });

  it('propagates missing role errors', async () => {
    catalog.getRole.mockRejectedValue(
      new NotFoundException('Authorization role not found'),
    );

    await expect(controller.getRole(RoleCode.ADMIN)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('requires an administrative role', () => {
    expect(
      reflector.get(
        AUTHORIZATION_METADATA.ROLES,

        AdminAuthorizationController,
      ),
    ).toEqual({
      mode: AUTHORIZATION_MATCH_MODE.ANY,

      values: [IDENTITY_ROLE.ADMIN, IDENTITY_ROLE.SUPER_ADMIN],
    });
  });

  it('requires role read permission for listing roles', () => {
    expect(
      reflector.get(
        AUTHORIZATION_METADATA.PERMISSIONS,

        AdminAuthorizationController.prototype.listRoles,
      ),
    ).toEqual({
      mode: AUTHORIZATION_MATCH_MODE.ALL,

      values: [IDENTITY_PERMISSION.ROLE_READ],
    });
  });

  it('requires role read permission for retrieving a role', () => {
    expect(
      reflector.get(
        AUTHORIZATION_METADATA.PERMISSIONS,

        AdminAuthorizationController.prototype.getRole,
      ),
    ).toEqual({
      mode: AUTHORIZATION_MATCH_MODE.ALL,

      values: [IDENTITY_PERMISSION.ROLE_READ],
    });
  });

  it('requires permission read for listing permissions', () => {
    expect(
      reflector.get(
        AUTHORIZATION_METADATA.PERMISSIONS,

        AdminAuthorizationController.prototype.listPermissions,
      ),
    ).toEqual({
      mode: AUTHORIZATION_MATCH_MODE.ALL,

      values: [IDENTITY_PERMISSION.PERMISSION_READ],
    });
  });
});
