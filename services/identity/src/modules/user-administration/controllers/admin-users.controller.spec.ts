import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Reflector } from '@nestjs/core';

import { RoleCode, UserStatus } from '../../../generated/prisma/enums.js';

import { AUTHORIZATION_METADATA } from '../../authorization/constants/authorization.constants.js';

import { ADMIN_RATE_LIMIT_METADATA } from '../../authorization/constants/admin-rate-limit.constants.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import { ADMIN_USER_RATE_LIMIT_POLICY } from '../constants/admin-user-rate-limit.constants.js';

import { AdminUserListQueryDto } from '../dto/admin-user-list-query.dto.js';

import type { UserAdministrationService } from '../services/user-administration.service.js';

import { AdminUsersController } from './admin-users.controller.js';

describe('AdminUsersController', () => {
  const principal = {
    userId: '11111111-1111-4111-8111-111111111111',
    sessionId: '22222222-2222-4222-8222-222222222222',
  } as AuthenticatedPrincipal;

  const service = {
    listUsers: vi.fn(),
  };

  const controller = new AdminUsersController(
    service as unknown as UserAdministrationService,
  );

  const reflector = new Reflector();

  beforeEach(() => {
    vi.resetAllMocks();

    service.listUsers.mockResolvedValue({
      items: [],
      pagination: {
        limit: 20,
        offset: 0,
        total: 0,
        hasMore: false,
      },
    });
  });

  it('uses the authenticated actor', async () => {
    await controller.listUsers(principal, new AdminUserListQueryDto());

    expect(service.listUsers).toHaveBeenCalledWith({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },

      query: {
        search: undefined,
        status: undefined,
        role: undefined,
        limit: 20,
        offset: 0,
      },
    });
  });

  it('forwards validated query filters', async () => {
    const query = Object.assign(new AdminUserListQueryDto(), {
      search: 'learner',
      status: UserStatus.ACTIVE,
      role: RoleCode.STUDENT,
      limit: 10,
      offset: 20,
    });

    await controller.listUsers(principal, query);

    expect(service.listUsers).toHaveBeenCalledWith({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },

      query: {
        search: 'learner',
        status: UserStatus.ACTIVE,
        role: RoleCode.STUDENT,
        limit: 10,
        offset: 20,
      },
    });
  });

  it('requires an administrative role', () => {
    const requirement = reflector.get(
      AUTHORIZATION_METADATA.ROLES,
      AdminUsersController,
    );

    expect(requirement).toMatchObject({
      mode: 'ANY',
      values: expect.arrayContaining([RoleCode.ADMIN, RoleCode.SUPER_ADMIN]),
    });
  });

  it('requires USER_LIST permission', () => {
    const requirement = reflector.get(
      AUTHORIZATION_METADATA.PERMISSIONS,
      AdminUsersController.prototype.listUsers,
    );

    expect(requirement).toMatchObject({
      mode: 'ALL',
      values: [IDENTITY_PERMISSION.USER_LIST],
    });
  });

  it('applies the user listing rate limit', () => {
    const policy = reflector.get(
      ADMIN_RATE_LIMIT_METADATA,
      AdminUsersController.prototype.listUsers,
    );

    expect(policy).toEqual(ADMIN_USER_RATE_LIMIT_POLICY.USER_LIST);
  });
});
