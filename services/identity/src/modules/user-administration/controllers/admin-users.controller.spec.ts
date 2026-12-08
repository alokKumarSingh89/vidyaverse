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

import type { AdminUserDetailsService } from '../services/admin-user-details.service.js';

import { AdminUsersController } from './admin-users.controller.js';

describe('AdminUsersController', () => {
  const principal = {
    userId: '11111111-1111-4111-8111-111111111111',
    sessionId: '22222222-2222-4222-8222-222222222222',
  } as AuthenticatedPrincipal;

  const targetUserId = '33333333-3333-4333-8333-333333333333';

  const service = {
    listUsers: vi.fn(),
  };

  const detailsService = {
    getUser: vi.fn(),
  };

  const controller = new AdminUsersController(
    service as unknown as UserAdministrationService,
    detailsService as unknown as AdminUserDetailsService,
  );

  const reflector = new Reflector();

  const listResult = {
    items: [],
    pagination: {
      limit: 20,
      offset: 0,
      total: 0,
      hasMore: false,
    },
  };

  const detailsResult = {
    id: targetUserId,
    email: 'learner@example.test',
    displayName: 'Test Learner',
    status: UserStatus.ACTIVE,
    roles: [],
    hasCredential: true,
    sessions: {
      total: 0,
      active: 0,
      revoked: 0,
      expired: 0,
    },
    devices: {
      total: 0,
      active: 0,
      revoked: 0,
    },
  };

  beforeEach(() => {
    vi.resetAllMocks();

    service.listUsers.mockResolvedValue(listResult);

    detailsService.getUser.mockResolvedValue(detailsResult);
  });

  it('uses the authenticated actor for listing', async () => {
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
    expect(
      reflector.get(AUTHORIZATION_METADATA.ROLES, AdminUsersController),
    ).toMatchObject({
      mode: 'ANY',
      values: expect.arrayContaining([RoleCode.ADMIN, RoleCode.SUPER_ADMIN]),
    });
  });

  it('requires USER_LIST permission for listing', () => {
    expect(
      reflector.get(
        AUTHORIZATION_METADATA.PERMISSIONS,
        AdminUsersController.prototype.listUsers,
      ),
    ).toMatchObject({
      mode: 'ALL',
      values: [IDENTITY_PERMISSION.USER_LIST],
    });
  });

  it('applies the listing rate limit', () => {
    expect(
      reflector.get(
        ADMIN_RATE_LIMIT_METADATA,
        AdminUsersController.prototype.listUsers,
      ),
    ).toEqual(ADMIN_USER_RATE_LIMIT_POLICY.USER_LIST);
  });

  it('returns the listing result', async () => {
    await expect(
      controller.listUsers(principal, new AdminUserListQueryDto()),
    ).resolves.toEqual(listResult);
  });

  it('uses the authenticated actor for details', async () => {
    await controller.getUser(principal, targetUserId);

    expect(detailsService.getUser).toHaveBeenCalledWith({
      actor: {
        userId: principal.userId,
        sessionId: principal.sessionId,
      },
      targetUserId,
    });
  });

  it('returns the details result', async () => {
    await expect(controller.getUser(principal, targetUserId)).resolves.toEqual(
      detailsResult,
    );
  });

  it('requires USER_READ permission for details', () => {
    expect(
      reflector.get(
        AUTHORIZATION_METADATA.PERMISSIONS,
        AdminUsersController.prototype.getUser,
      ),
    ).toMatchObject({
      mode: 'ALL',
      values: [IDENTITY_PERMISSION.USER_READ],
    });
  });

  it('applies the details rate limit', () => {
    expect(
      reflector.get(
        ADMIN_RATE_LIMIT_METADATA,
        AdminUsersController.prototype.getUser,
      ),
    ).toEqual(ADMIN_USER_RATE_LIMIT_POLICY.USER_READ);
  });

  it('uses independent listing and details quotas', () => {
    expect(ADMIN_USER_RATE_LIMIT_POLICY.USER_LIST.name).not.toBe(
      ADMIN_USER_RATE_LIMIT_POLICY.USER_READ.name,
    );
  });

  it('propagates details service failures', async () => {
    const error = new Error('Service unavailable');

    detailsService.getUser.mockRejectedValue(error);

    await expect(controller.getUser(principal, targetUserId)).rejects.toBe(
      error,
    );
  });
});
