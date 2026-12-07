import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../../generated/prisma/client.js';

import {
  RoleCode,
  SecurityAuditAction,
  SecurityAuditOutcome,
  UserStatus,
} from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import type { SecurityAuditService } from '../../security-audit/services/security-audit.service.js';

import type { RoleManagementRepository } from '../repositories/role-management.repository.js';

import { IDENTITY_PERMISSION } from '../constants/permission.constants.js';

import { ROLE_MANAGEMENT_ERROR } from '../constants/role-management.constants.js';

import { RoleManagementService } from './role-management.service.js';

describe('RoleManagementService', () => {
  const actorUserId = '11111111-1111-4111-8111-111111111111';

  const targetUserId = '22222222-2222-4222-8222-222222222222';

  const actorSessionId = '33333333-3333-4333-8333-333333333333';

  const roleId = '44444444-4444-4444-8444-444444444444';

  const now = new Date('2026-12-07T10:00:00.000Z');

  const actor = {
    userId: actorUserId,

    sessionId: actorSessionId,
  };

  const actorUser = {
    id: actorUserId,

    status: UserStatus.ACTIVE,

    emailVerifiedAt: now,
  };

  const targetUser = {
    id: targetUserId,

    status: UserStatus.ACTIVE,

    emailVerifiedAt: now,
  };

  const adminAuthorization = {
    roles: [RoleCode.ADMIN],

    permissions: [
      IDENTITY_PERMISSION.ROLE_READ,
      IDENTITY_PERMISSION.ROLE_ASSIGN,
      IDENTITY_PERMISSION.ROLE_REVOKE,
    ],
  };

  const superAdminAuthorization = {
    ...adminAuthorization,

    roles: [RoleCode.SUPER_ADMIN],
  };

  const studentAuthorization = {
    roles: [RoleCode.STUDENT],

    permissions: [IDENTITY_PERMISSION.LEARNING_ACCESS],
  };

  const input = {
    actor,

    targetUserId,

    roleCode: RoleCode.CONTENT_MANAGER,
  };

  const transaction = {
    $executeRaw: vi.fn(),
  } as unknown as Prisma.TransactionClient;

  const prisma = {
    $transaction: vi.fn(),
  };

  const repository = {
    lockUsers: vi.fn(),

    hasActiveSession: vi.fn(),

    resolveAuthorization: vi.fn(),

    findRole: vi.fn(),

    listUserRoles: vi.fn(),

    assignRole: vi.fn(),

    revokeRole: vi.fn(),

    countOtherActiveSuperAdministrators: vi.fn(),

    hasCredential: vi.fn(),
  };

  const audit = {
    recordRoleMutation: vi.fn(),
  };

  let service: RoleManagementService;

  function useAuthorizations(
    actorAuthorization: {
      roles: RoleCode[];

      permissions: string[];
    },

    targetAuthorization: {
      roles: RoleCode[];

      permissions: string[];
    },
  ) {
    repository.resolveAuthorization.mockReset().mockImplementation(
      async (
        _transaction: Prisma.TransactionClient,

        userId: string,
      ) => (userId === actorUserId ? actorAuthorization : targetAuthorization),
    );
  }

  beforeEach(() => {
    vi.resetAllMocks();

    vi.mocked(transaction.$executeRaw).mockResolvedValue(0);

    prisma.$transaction.mockImplementation(
      async (operation: (tx: Prisma.TransactionClient) => Promise<unknown>) =>
        operation(transaction),
    );

    repository.lockUsers.mockResolvedValue([actorUser, targetUser]);

    repository.hasActiveSession.mockResolvedValue(true);

    useAuthorizations(
      adminAuthorization,

      studentAuthorization,
    );

    repository.findRole.mockImplementation(
      async (
        _transaction: Prisma.TransactionClient,

        code: RoleCode,
      ) => ({
        id: roleId,

        code,
      }),
    );

    repository.listUserRoles.mockResolvedValue([
      {
        code: RoleCode.STUDENT,

        name: 'Student',

        assignedAt: now,
      },
    ]);

    repository.assignRole.mockResolvedValue(true);

    repository.revokeRole.mockResolvedValue(true);

    repository.hasCredential.mockResolvedValue(true);

    repository.countOtherActiveSuperAdministrators.mockResolvedValue(1);

    audit.recordRoleMutation.mockResolvedValue(undefined);

    service = new RoleManagementService(
      prisma as unknown as PrismaService,

      repository as unknown as RoleManagementRepository,

      audit as unknown as SecurityAuditService,
    );
  });

  describe('Input validation', () => {
    it('rejects invalid target identifiers before opening a transaction', async () => {
      await expect(
        service.assignRole({
          ...input,

          targetUserId: 'invalid',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('rejects invalid role codes before opening a transaction', async () => {
      await expect(
        service.assignRole({
          ...input,

          roleCode: 'INVALID_ROLE' as RoleCode,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('Transaction handling', () => {
    it('uses bounded transaction settings', async () => {
      await service.assignRole(input);

      expect(prisma.$transaction).toHaveBeenCalledWith(
        expect.any(Function),

        {
          isolationLevel: 'ReadCommitted',

          maxWait: 5000,

          timeout: 10000,
        },
      );
    });

    it('acquires the advisory lock before locking users', async () => {
      await service.assignRole(input);

      const advisoryLockOrder = vi.mocked(transaction.$executeRaw).mock
        .invocationCallOrder[0];

      const userLockOrder = repository.lockUsers.mock.invocationCallOrder[0];

      expect(advisoryLockOrder).toBeLessThan(userLockOrder);
    });

    it('locks actor and target accounts', async () => {
      await service.assignRole(input);

      expect(repository.lockUsers).toHaveBeenCalledWith(
        transaction,

        actorUserId,

        targetUserId,
      );
    });

    it('revalidates the actor session inside the transaction', async () => {
      await service.assignRole(input);

      expect(repository.hasActiveSession).toHaveBeenCalledWith(
        transaction,

        actorUserId,

        actorSessionId,
      );
    });
  });

  describe('Authentication revalidation', () => {
    it('rejects missing actor accounts', async () => {
      repository.lockUsers.mockResolvedValue([targetUser]);

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it.each([
      UserStatus.SUSPENDED,

      UserStatus.DEACTIVATED,

      UserStatus.PENDING_VERIFICATION,
    ])('rejects actor status %s', async (status) => {
      repository.lockUsers.mockResolvedValue([
        {
          ...actorUser,

          status,
        },

        targetUser,
      ]);

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );

      expect(repository.assignRole).not.toHaveBeenCalled();
    });

    it('rejects unverified actors', async () => {
      repository.lockUsers.mockResolvedValue([
        {
          ...actorUser,

          emailVerifiedAt: null,
        },

        targetUser,
      ]);

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
    });

    it('rejects revoked or expired sessions', async () => {
      repository.hasActiveSession.mockResolvedValue(false);

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );

      expect(repository.resolveAuthorization).not.toHaveBeenCalled();
    });
  });

  describe('Authorization revalidation', () => {
    it('rejects non-administrative actors', async () => {
      useAuthorizations(
        studentAuthorization,

        studentAuthorization,
      );

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('rejects ADMIN without assignment permission', async () => {
      useAuthorizations(
        {
          roles: [RoleCode.ADMIN],

          permissions: [],
        },

        studentAuthorization,
      );

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('rejects SUPER_ADMIN without explicit permission', async () => {
      useAuthorizations(
        {
          roles: [RoleCode.SUPER_ADMIN],

          permissions: [],
        },

        studentAuthorization,
      );

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('rejects revocation without revoke permission', async () => {
      useAuthorizations(
        {
          roles: [RoleCode.ADMIN],

          permissions: [IDENTITY_PERMISSION.ROLE_ASSIGN],
        },

        studentAuthorization,
      );

      await expect(service.revokeRole(input)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('does not reveal target existence to unauthorized actors', async () => {
      repository.lockUsers.mockResolvedValue([actorUser]);

      useAuthorizations(
        studentAuthorization,

        studentAuthorization,
      );

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('returns 404 for missing targets after authorization', async () => {
      repository.lockUsers.mockResolvedValue([actorUser]);

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('Privilege escalation prevention', () => {
    it('rejects self-assignment', async () => {
      await expect(
        service.assignRole({
          ...input,

          targetUserId: actorUserId,
        }),
      ).rejects.toThrow(ROLE_MANAGEMENT_ERROR.SELF_MODIFICATION);
    });

    it('rejects self-revocation', async () => {
      await expect(
        service.revokeRole({
          ...input,

          targetUserId: actorUserId,
        }),
      ).rejects.toThrow(ROLE_MANAGEMENT_ERROR.SELF_MODIFICATION);
    });

    it.each([RoleCode.ADMIN, RoleCode.SUPER_ADMIN])(
      'prevents ADMIN from assigning %s',
      async (roleCode) => {
        await expect(
          service.assignRole({
            ...input,

            roleCode,
          }),
        ).rejects.toBeInstanceOf(ForbiddenException);

        expect(repository.assignRole).not.toHaveBeenCalled();
      },
    );

    it.each([RoleCode.ADMIN, RoleCode.SUPER_ADMIN])(
      'prevents ADMIN from modifying a target with %s',
      async (role) => {
        useAuthorizations(
          adminAuthorization,

          {
            roles: [RoleCode.STUDENT, role],

            permissions: [],
          },
        );

        await expect(service.assignRole(input)).rejects.toBeInstanceOf(
          ForbiddenException,
        );
      },
    );

    it('allows SUPER_ADMIN to assign ADMIN', async () => {
      useAuthorizations(
        superAdminAuthorization,

        studentAuthorization,
      );

      await expect(
        service.assignRole({
          ...input,

          roleCode: RoleCode.ADMIN,
        }),
      ).resolves.toEqual({
        success: true,

        userId: targetUserId,

        roleCode: RoleCode.ADMIN,

        changed: true,
      });
    });

    it('allows SUPER_ADMIN to assign SUPER_ADMIN', async () => {
      useAuthorizations(
        superAdminAuthorization,

        studentAuthorization,
      );

      await expect(
        service.assignRole({
          ...input,

          roleCode: RoleCode.SUPER_ADMIN,
        }),
      ).resolves.toEqual({
        success: true,

        userId: targetUserId,

        roleCode: RoleCode.SUPER_ADMIN,

        changed: true,
      });
    });
  });

  describe('Role assignment', () => {
    it('assigns an ordinary role', async () => {
      await expect(service.assignRole(input)).resolves.toEqual({
        success: true,

        userId: targetUserId,

        roleCode: RoleCode.CONTENT_MANAGER,

        changed: true,
      });

      expect(repository.assignRole).toHaveBeenCalledWith(
        transaction,

        targetUserId,

        roleId,
      );
    });

    it('returns no change for an existing role', async () => {
      repository.assignRole.mockResolvedValue(false);

      const result = await service.assignRole(input);

      expect(result.changed).toBe(false);
    });

    it.each([
      UserStatus.SUSPENDED,

      UserStatus.DEACTIVATED,

      UserStatus.PENDING_VERIFICATION,
    ])('rejects role assignment for target status %s', async (status) => {
      repository.lockUsers.mockResolvedValue([
        actorUser,

        {
          ...targetUser,

          status,
        },
      ]);

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('rejects unverified target accounts', async () => {
      repository.lockUsers.mockResolvedValue([
        actorUser,

        {
          ...targetUser,

          emailVerifiedAt: null,
        },
      ]);

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('requires credentials for administrative role assignment', async () => {
      useAuthorizations(
        superAdminAuthorization,

        studentAuthorization,
      );

      repository.hasCredential.mockResolvedValue(false);

      await expect(
        service.assignRole({
          ...input,

          roleCode: RoleCode.ADMIN,
        }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('returns 404 for an unseeded role', async () => {
      repository.findRole.mockResolvedValue(null);

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('Role revocation', () => {
    it('revokes an existing ordinary role', async () => {
      const result = await service.revokeRole(input);

      expect(result.changed).toBe(true);

      expect(repository.revokeRole).toHaveBeenCalledWith(
        transaction,

        targetUserId,

        roleId,
      );
    });

    it('returns no change for an absent role', async () => {
      repository.revokeRole.mockResolvedValue(false);

      const result = await service.revokeRole(input);

      expect(result.changed).toBe(false);
    });

    it('allows role revocation for suspended targets', async () => {
      repository.lockUsers.mockResolvedValue([
        actorUser,

        {
          ...targetUser,

          status: UserStatus.SUSPENDED,
        },
      ]);

      await expect(service.revokeRole(input)).resolves.toMatchObject({
        changed: true,
      });
    });

    it('protects the last eligible SUPER_ADMIN', async () => {
      useAuthorizations(
        superAdminAuthorization,

        superAdminAuthorization,
      );

      repository.countOtherActiveSuperAdministrators.mockResolvedValue(0);

      await expect(
        service.revokeRole({
          ...input,

          roleCode: RoleCode.SUPER_ADMIN,
        }),
      ).rejects.toThrow(ROLE_MANAGEMENT_ERROR.LAST_SUPER_ADMIN);

      expect(repository.revokeRole).not.toHaveBeenCalled();
    });

    it('allows SUPER_ADMIN revocation when another eligible administrator remains', async () => {
      useAuthorizations(
        superAdminAuthorization,

        superAdminAuthorization,
      );

      await expect(
        service.revokeRole({
          ...input,

          roleCode: RoleCode.SUPER_ADMIN,
        }),
      ).resolves.toMatchObject({
        changed: true,
      });

      expect(
        repository.countOtherActiveSuperAdministrators,
      ).toHaveBeenCalledWith(
        transaction,

        targetUserId,
      );
    });

    it('does not check the last administrator for ordinary roles', async () => {
      await service.revokeRole(input);

      expect(
        repository.countOtherActiveSuperAdministrators,
      ).not.toHaveBeenCalled();
    });
  });

  describe('Role listing', () => {
    it('lists assigned roles for an authorized actor', async () => {
      await expect(
        service.listUserRoles({
          actor,

          targetUserId,
        }),
      ).resolves.toEqual({
        userId: targetUserId,

        roles: [
          {
            code: RoleCode.STUDENT,

            name: 'Student',

            assignedAt: now,
          },
        ],
      });
    });

    it('requires explicit role read permission', async () => {
      useAuthorizations(
        {
          roles: [RoleCode.ADMIN],

          permissions: [],
        },

        studentAuthorization,
      );

      await expect(
        service.listUserRoles({
          actor,

          targetUserId,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('prevents ADMIN from inspecting privileged targets', async () => {
      useAuthorizations(
        adminAuthorization,

        superAdminAuthorization,
      );

      await expect(
        service.listUserRoles({
          actor,

          targetUserId,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('Security audit', () => {
    it('records successful assignment in the same transaction', async () => {
      await service.assignRole(input);

      expect(audit.recordRoleMutation).toHaveBeenCalledExactlyOnceWith(
        transaction,

        {
          action: SecurityAuditAction.ROLE_ASSIGNED,

          outcome: SecurityAuditOutcome.SUCCESS,

          actorUserId,

          actorSessionId,

          targetUserId,

          roleCode: RoleCode.CONTENT_MANAGER,
        },
      );
    });

    it('records successful revocation', async () => {
      await service.revokeRole(input);

      expect(audit.recordRoleMutation).toHaveBeenCalledWith(
        transaction,

        expect.objectContaining({
          action: SecurityAuditAction.ROLE_REVOKED,

          outcome: SecurityAuditOutcome.SUCCESS,
        }),
      );
    });

    it('records no-change assignments', async () => {
      repository.assignRole.mockResolvedValue(false);

      await service.assignRole(input);

      expect(audit.recordRoleMutation).toHaveBeenCalledWith(
        transaction,

        expect.objectContaining({
          outcome: SecurityAuditOutcome.NO_CHANGE,
        }),
      );
    });

    it('records no-change revocations', async () => {
      repository.revokeRole.mockResolvedValue(false);

      await service.revokeRole(input);

      expect(audit.recordRoleMutation).toHaveBeenCalledWith(
        transaction,

        expect.objectContaining({
          outcome: SecurityAuditOutcome.NO_CHANGE,
        }),
      );
    });

    it('writes audit events after the role mutation', async () => {
      await service.assignRole(input);

      expect(repository.assignRole.mock.invocationCallOrder[0]).toBeLessThan(
        audit.recordRoleMutation.mock.invocationCallOrder[0],
      );
    });

    it('does not record successful audit events for denied operations', async () => {
      useAuthorizations(
        studentAuthorization,

        studentAuthorization,
      );

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        ForbiddenException,
      );

      expect(audit.recordRoleMutation).not.toHaveBeenCalled();
    });

    it('rejects the transaction callback when audit persistence fails', async () => {
      audit.recordRoleMutation.mockRejectedValue(
        new Error('Audit write failed'),
      );

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
    });
  });

  describe('Infrastructure failures', () => {
    it('returns 503 when the advisory lock fails', async () => {
      vi.mocked(transaction.$executeRaw).mockRejectedValue(
        new Error('Lock timeout'),
      );

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );

      expect(repository.lockUsers).not.toHaveBeenCalled();
    });

    it('returns 503 when role persistence fails', async () => {
      repository.assignRole.mockRejectedValue(
        new Error('Database write failed'),
      );

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );

      expect(audit.recordRoleMutation).not.toHaveBeenCalled();
    });

    it('sanitizes transaction failures', async () => {
      prisma.$transaction.mockRejectedValue(
        new Error('Sensitive database connection details'),
      );

      await expect(service.assignRole(input)).rejects.toThrow(
        ROLE_MANAGEMENT_ERROR.UNAVAILABLE,
      );
    });
  });
});
