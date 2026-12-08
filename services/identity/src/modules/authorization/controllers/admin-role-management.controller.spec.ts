import {
  ForbiddenException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { Reflector } from '@nestjs/core';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RoleCode } from '../../../generated/prisma/enums.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import {
  AUTHORIZATION_METADATA,
  AUTHORIZATION_MATCH_MODE,
} from '../constants/authorization.constants.js';

import { IDENTITY_PERMISSION } from '../constants/permission.constants.js';

import type { RoleManagementService } from '../services/role-management.service.js';

import { AdminRoleManagementController } from './admin-role-management.controller.js';

describe('AdminRoleManagementController', () => {
  const actorUserId = '11111111-1111-4111-8111-111111111111';

  const actorSessionId = '22222222-2222-4222-8222-222222222222';

  const targetUserId = '33333333-3333-4333-8333-333333333333';

  const principal = {
    userId: actorUserId,

    sessionId: actorSessionId,

    tokenId: '44444444-4444-4444-8444-444444444444',

    issuedAt: 100,

    expiresAt: 400,
  } satisfies AuthenticatedPrincipal;

  const actor = {
    userId: actorUserId,
    sessionId: actorSessionId,
  };

  const assignedAt = new Date();

  const listResult = {
    userId: targetUserId,

    roles: [
      {
        code: RoleCode.STUDENT,
        name: 'Student',
        assignedAt,
      },
    ],
  };

  const mutationResult = {
    success: true,

    userId: targetUserId,

    roleCode: RoleCode.CONTENT_MANAGER,

    changed: true,

    revokedSessions: 2,
  };

  const roleManagement = {
    listUserRoles: vi.fn(),

    assignRole: vi.fn(),

    revokeRole: vi.fn(),
  };

  const authorization = 'a'.repeat(43);

  const reflector = new Reflector();

  let controller: AdminRoleManagementController;

  beforeEach(() => {
    vi.resetAllMocks();

    roleManagement.listUserRoles.mockResolvedValue(listResult);

    roleManagement.assignRole.mockResolvedValue(mutationResult);

    roleManagement.revokeRole.mockResolvedValue(mutationResult);

    controller = new AdminRoleManagementController(
      roleManagement as unknown as RoleManagementService,
    );
  });

  describe('Role listing', () => {
    it('returns assigned user roles', async () => {
      await expect(
        controller.listUserRoles(principal, targetUserId),
      ).resolves.toEqual(listResult);
    });

    it('uses the authenticated actor identity', async () => {
      await controller.listUserRoles(principal, targetUserId);

      expect(roleManagement.listUserRoles).toHaveBeenCalledExactlyOnceWith({
        actor,

        targetUserId,
      });
    });

    it('propagates authorization failures', async () => {
      roleManagement.listUserRoles.mockRejectedValue(new ForbiddenException());

      await expect(
        controller.listUserRoles(principal, targetUserId),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('Role assignment', () => {
    it('returns the assignment result', async () => {
      await expect(
        controller.assignRole(
          principal,
          targetUserId,
          RoleCode.CONTENT_MANAGER,
          authorization,
        ),
      ).resolves.toEqual(mutationResult);
    });

    it('passes authenticated actor and target', async () => {
      await controller.assignRole(
        principal,
        targetUserId,
        RoleCode.CONTENT_MANAGER,
        authorization,
      );

      expect(roleManagement.assignRole).toHaveBeenCalledExactlyOnceWith({
        authorization,
        actor,

        targetUserId,

        roleCode: RoleCode.CONTENT_MANAGER,
      });
    });

    it('returns no-change assignments', async () => {
      roleManagement.assignRole.mockResolvedValue({
        ...mutationResult,

        changed: false,

        revokedSessions: 0,
      });

      await expect(
        controller.assignRole(
          principal,
          targetUserId,
          RoleCode.CONTENT_MANAGER,
          authorization,
        ),
      ).resolves.toMatchObject({
        changed: false,

        revokedSessions: 0,
      });
    });

    it('propagates privilege escalation rejection', async () => {
      roleManagement.assignRole.mockRejectedValue(new ForbiddenException());

      await expect(
        controller.assignRole(
          principal,
          targetUserId,
          RoleCode.SUPER_ADMIN,
          authorization,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('Role revocation', () => {
    it('returns the revocation result', async () => {
      await expect(
        controller.revokeRole(
          principal,
          targetUserId,
          RoleCode.CONTENT_MANAGER,
          authorization,
        ),
      ).resolves.toEqual(mutationResult);
    });

    it('passes authenticated actor and target', async () => {
      await controller.revokeRole(
        principal,
        targetUserId,
        RoleCode.CONTENT_MANAGER,
        authorization,
      );

      expect(roleManagement.revokeRole).toHaveBeenCalledExactlyOnceWith({
        authorization,
        actor,

        targetUserId,

        roleCode: RoleCode.CONTENT_MANAGER,
      });
    });

    it('returns no-change revocations', async () => {
      roleManagement.revokeRole.mockResolvedValue({
        ...mutationResult,

        changed: false,

        revokedSessions: 0,
      });

      await expect(
        controller.revokeRole(
          principal,
          targetUserId,
          RoleCode.CONTENT_MANAGER,
          authorization,
        ),
      ).resolves.toMatchObject({
        changed: false,

        revokedSessions: 0,
      });
    });
  });

  describe('Security metadata', () => {
    it('requires an administrative role', () => {
      expect(
        reflector.get(
          AUTHORIZATION_METADATA.ROLES,
          AdminRoleManagementController,
        ),
      ).toEqual({
        mode: AUTHORIZATION_MATCH_MODE.ANY,

        values: [RoleCode.ADMIN, RoleCode.SUPER_ADMIN],
      });
    });

    it.each([
      ['listUserRoles', IDENTITY_PERMISSION.ROLE_READ],
      ['assignRole', IDENTITY_PERMISSION.ROLE_ASSIGN],
      ['revokeRole', IDENTITY_PERMISSION.ROLE_REVOKE],
    ] as const)('requires explicit permission for %s', (method, permission) => {
      expect(
        reflector.get(
          AUTHORIZATION_METADATA.PERMISSIONS,

          AdminRoleManagementController.prototype[method],
        ),
      ).toEqual({
        mode: AUTHORIZATION_MATCH_MODE.ALL,

        values: [permission],
      });
    });
  });

  describe('Failure propagation', () => {
    it('propagates invalid actor sessions', async () => {
      roleManagement.assignRole.mockRejectedValue(new UnauthorizedException());

      await expect(
        controller.assignRole(
          principal,
          targetUserId,
          RoleCode.CONTENT_MANAGER,
          authorization,
        ),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('propagates infrastructure failures', async () => {
      roleManagement.revokeRole.mockRejectedValue(
        new ServiceUnavailableException(),
      );

      await expect(
        controller.revokeRole(
          principal,
          targetUserId,
          RoleCode.CONTENT_MANAGER,
          authorization,
        ),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
    });
  });
});

describe('Mandatory role mutation authorization', () => {
  const principal = {
    userId: '11111111-1111-4111-8111-111111111111',
    sessionId: '22222222-2222-4222-8222-222222222222',
    tokenId: '33333333-3333-4333-8333-333333333333',
    issuedAt: 100,
    expiresAt: 400,
  } satisfies AuthenticatedPrincipal;

  const targetUserId = '44444444-4444-4444-8444-444444444444';

  it.each(['assignRole', 'revokeRole'] as const)(
    'rejects missing or invalid authorization for %s',
    async (method) => {
      const service = {
        assignRole: vi.fn(),
        revokeRole: vi.fn(),
      };

      const controller = new AdminRoleManagementController(
        service as unknown as RoleManagementService,
      );

      for (const authorization of ['', 'invalid', undefined]) {
        await expect(
          controller[method](
            principal,
            targetUserId,
            RoleCode.CONTENT_MANAGER,
            authorization as string,
          ),
        ).rejects.toBeInstanceOf(ForbiddenException);
      }

      expect(service.assignRole).not.toHaveBeenCalled();
      expect(service.revokeRole).not.toHaveBeenCalled();
    },
  );
});
