import { consumeStepUpAuthorization } from '../../step-up/utils/consume-step-up-authorization.util.js';

import { getStepUpSecret } from '../../step-up/utils/step-up-secret.util.js';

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
  StepUpOperation,
  UserStatus,
} from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import type { SecurityAuditService } from '../../security-audit/services/security-audit.service.js';

import type { RoleManagementRepository } from '../repositories/role-management.repository.js';

import type { RoleSessionInvalidationService } from './role-session-invalidation.service.js';

import { IDENTITY_PERMISSION } from '../constants/permission.constants.js';

import { ROLE_MANAGEMENT_ERROR } from '../constants/role-management.constants.js';

import { RoleManagementService } from './role-management.service.js';

vi.mock('../../step-up/utils/consume-step-up-authorization.util.js', () => ({
  consumeStepUpAuthorization: vi.fn(),
}));

vi.mock('../../step-up/utils/step-up-secret.util.js', () => ({
  getStepUpSecret: vi.fn(),
}));

describe('RoleManagementService', () => {
  const actorUserId = '11111111-1111-4111-8111-111111111111';

  const targetUserId = '22222222-2222-4222-8222-222222222222';

  const actorSessionId = '33333333-3333-4333-8333-333333333333';

  const roleId = '44444444-4444-4444-8444-444444444444';

  const now = new Date();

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
      IDENTITY_PERMISSION.LEARNING_ACCESS,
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
    authorization: 'a'.repeat(43),
    actor,
    targetUserId,
    roleCode: RoleCode.CONTENT_MANAGER,
  };

  const findChildProfile = vi.fn();

  const transaction = {
    childProfile: {
      findUnique: findChildProfile,
    },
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

  const sessionInvalidation = {
    invalidate: vi.fn(),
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
    repository.resolveAuthorization
      .mockReset()
      .mockImplementation(
        async (_transaction: Prisma.TransactionClient, userId: string) =>
          userId === actorUserId ? actorAuthorization : targetAuthorization,
      );
  }

  beforeEach(() => {
    vi.resetAllMocks();

    findChildProfile.mockResolvedValue(null);

    vi.mocked(getStepUpSecret).mockReturnValue(Buffer.alloc(32, 1));

    vi.mocked(consumeStepUpAuthorization).mockResolvedValue(undefined);

    vi.mocked(transaction.$executeRaw).mockResolvedValue(0);

    prisma.$transaction.mockImplementation(
      async (operation: (tx: Prisma.TransactionClient) => Promise<unknown>) =>
        operation(transaction),
    );

    repository.lockUsers.mockResolvedValue([actorUser, targetUser]);

    repository.hasActiveSession.mockResolvedValue(true);

    useAuthorizations(adminAuthorization, studentAuthorization);

    repository.findRole.mockImplementation(
      async (_transaction: Prisma.TransactionClient, code: RoleCode) => ({
        id: roleId,
        code,
        permissions: [],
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

    sessionInvalidation.invalidate.mockResolvedValue(2);

    service = new RoleManagementService(
      prisma as unknown as PrismaService,

      repository as unknown as RoleManagementRepository,

      audit as unknown as SecurityAuditService,

      sessionInvalidation as unknown as RoleSessionInvalidationService,
    );
  });

  describe('Input validation', () => {
    it('rejects invalid target identifiers', async () => {
      await expect(
        service.assignRole({
          ...input,
          targetUserId: 'invalid',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('rejects invalid role codes', async () => {
      await expect(
        service.assignRole({
          ...input,
          roleCode: 'INVALID' as RoleCode,
        }),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('Transaction security', () => {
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

    it('acquires advisory lock before user locks', async () => {
      await service.assignRole(input);

      expect(
        vi.mocked(transaction.$executeRaw).mock.invocationCallOrder[0],
      ).toBeLessThan(repository.lockUsers.mock.invocationCallOrder[0]);
    });

    it('locks both actor and target', async () => {
      await service.assignRole(input);

      expect(repository.lockUsers).toHaveBeenCalledWith(
        transaction,
        actorUserId,
        targetUserId,
      );
    });

    it('revalidates the actor session', async () => {
      await service.assignRole(input);

      expect(repository.hasActiveSession).toHaveBeenCalledWith(
        transaction,
        actorUserId,
        actorSessionId,
      );
    });
  });

  describe('Authentication', () => {
    it('rejects missing actors', async () => {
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
        { ...actorUser, status },
        targetUser,
      ]);

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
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

    it('rejects invalid sessions', async () => {
      repository.hasActiveSession.mockResolvedValue(false);

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );

      expect(repository.resolveAuthorization).not.toHaveBeenCalled();
    });
  });

  describe('Authorization', () => {
    it('rejects non-administrative actors', async () => {
      useAuthorizations(studentAuthorization, studentAuthorization);

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it.each([RoleCode.ADMIN, RoleCode.SUPER_ADMIN])(
      'requires explicit permission for %s',
      async (role) => {
        useAuthorizations(
          {
            roles: [role],
            permissions: [],
          },
          studentAuthorization,
        );

        await expect(service.assignRole(input)).rejects.toBeInstanceOf(
          ForbiddenException,
        );
      },
    );

    it('requires explicit revocation permission', async () => {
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

    it('hides target existence from unauthorized actors', async () => {
      repository.lockUsers.mockResolvedValue([actorUser]);

      useAuthorizations(studentAuthorization, studentAuthorization);

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('returns 404 for missing authorized targets', async () => {
      repository.lockUsers.mockResolvedValue([actorUser]);

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('Privilege escalation', () => {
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
      },
    );

    it.each([RoleCode.ADMIN, RoleCode.SUPER_ADMIN])(
      'prevents ADMIN from modifying target with %s',
      async (role) => {
        useAuthorizations(adminAuthorization, {
          roles: [RoleCode.STUDENT, role],
          permissions: [],
        });

        await expect(service.assignRole(input)).rejects.toBeInstanceOf(
          ForbiddenException,
        );
      },
    );

    it.each([RoleCode.ADMIN, RoleCode.SUPER_ADMIN])(
      'allows SUPER_ADMIN to assign %s',
      async (roleCode) => {
        useAuthorizations(superAdminAuthorization, studentAuthorization);

        await expect(
          service.assignRole({
            ...input,
            roleCode,
          }),
        ).resolves.toEqual({
          success: true,
          userId: targetUserId,
          roleCode,
          changed: true,
          revokedSessions: 2,
        });
      },
    );
  });

  describe('Assignment', () => {
    it('assigns ordinary roles', async () => {
      await expect(service.assignRole(input)).resolves.toEqual({
        success: true,
        userId: targetUserId,
        roleCode: RoleCode.CONTENT_MANAGER,
        changed: true,
        revokedSessions: 2,
      });

      expect(repository.assignRole).toHaveBeenCalledWith(
        transaction,
        targetUserId,
        roleId,
      );
    });

    it.each([
      UserStatus.SUSPENDED,
      UserStatus.DEACTIVATED,
      UserStatus.PENDING_VERIFICATION,
    ])('rejects assignment to target status %s', async (status) => {
      repository.lockUsers.mockResolvedValue([
        actorUser,
        { ...targetUser, status },
      ]);

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('rejects unverified targets', async () => {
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

    it('requires credentials for administrative roles', async () => {
      useAuthorizations(superAdminAuthorization, studentAuthorization);

      repository.hasCredential.mockResolvedValue(false);

      await expect(
        service.assignRole({
          ...input,
          roleCode: RoleCode.ADMIN,
        }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('rejects unseeded roles', async () => {
      repository.findRole.mockResolvedValue(null);

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('Revocation', () => {
    it('revokes existing roles', async () => {
      await expect(service.revokeRole(input)).resolves.toMatchObject({
        changed: true,
        revokedSessions: 2,
      });

      expect(repository.revokeRole).toHaveBeenCalledWith(
        transaction,
        targetUserId,
        roleId,
      );
    });

    it('allows revocation from suspended targets', async () => {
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
      useAuthorizations(superAdminAuthorization, superAdminAuthorization);

      repository.countOtherActiveSuperAdministrators.mockResolvedValue(0);

      await expect(
        service.revokeRole({
          ...input,
          roleCode: RoleCode.SUPER_ADMIN,
        }),
      ).rejects.toThrow(ROLE_MANAGEMENT_ERROR.LAST_SUPER_ADMIN);

      expect(repository.revokeRole).not.toHaveBeenCalled();
    });

    it('allows revocation when another eligible SUPER_ADMIN remains', async () => {
      useAuthorizations(superAdminAuthorization, superAdminAuthorization);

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
      ).toHaveBeenCalledWith(transaction, targetUserId);
    });

    it('skips SUPER_ADMIN count for ordinary roles', async () => {
      await service.revokeRole(input);

      expect(
        repository.countOtherActiveSuperAdministrators,
      ).not.toHaveBeenCalled();
    });
  });

  describe('Session invalidation', () => {
    it.each(['assignRole', 'revokeRole'] as const)(
      'invalidates target sessions during %s',
      async (method) => {
        await service[method](input);

        expect(sessionInvalidation.invalidate).toHaveBeenCalledExactlyOnceWith(
          transaction,
          targetUserId,
        );
      },
    );

    it.each(['assignRole', 'revokeRole'] as const)(
      'preserves sessions for no-change %s',
      async (method) => {
        repository[method].mockResolvedValue(false);

        await expect(service[method](input)).resolves.toMatchObject({
          changed: false,
          revokedSessions: 0,
        });

        expect(sessionInvalidation.invalidate).not.toHaveBeenCalled();

        expect(audit.recordRoleMutation).toHaveBeenCalledWith(
          transaction,

          expect.objectContaining({
            outcome: SecurityAuditOutcome.NO_CHANGE,
          }),
        );
      },
    );

    it('invalidates sessions after mutation and before audit', async () => {
      await service.assignRole(input);

      const mutationOrder = repository.assignRole.mock.invocationCallOrder[0];

      const invalidationOrder =
        sessionInvalidation.invalidate.mock.invocationCallOrder[0];

      const auditOrder = audit.recordRoleMutation.mock.invocationCallOrder[0];

      expect(mutationOrder).toBeLessThan(invalidationOrder);

      expect(invalidationOrder).toBeLessThan(auditOrder);
    });

    it('rejects transaction when invalidation fails', async () => {
      sessionInvalidation.invalidate.mockRejectedValue(
        new Error('Invalidation failed'),
      );

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );

      expect(audit.recordRoleMutation).not.toHaveBeenCalled();
    });
  });

  describe('Role listing', () => {
    it('lists authorized target roles', async () => {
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

      expect(sessionInvalidation.invalidate).not.toHaveBeenCalled();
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
      useAuthorizations(adminAuthorization, superAdminAuthorization);

      await expect(
        service.listUserRoles({
          actor,
          targetUserId,
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('Security audit', () => {
    it('records successful assignments', async () => {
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

    it('records successful revocations', async () => {
      await service.revokeRole(input);

      expect(audit.recordRoleMutation).toHaveBeenCalledWith(
        transaction,

        expect.objectContaining({
          action: SecurityAuditAction.ROLE_REVOKED,

          outcome: SecurityAuditOutcome.SUCCESS,
        }),
      );
    });

    it('does not record success for denied requests', async () => {
      useAuthorizations(studentAuthorization, studentAuthorization);

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        ForbiddenException,
      );

      expect(audit.recordRoleMutation).not.toHaveBeenCalled();

      expect(sessionInvalidation.invalidate).not.toHaveBeenCalled();
    });

    it('rejects transaction on audit failure', async () => {
      audit.recordRoleMutation.mockRejectedValue(new Error('Audit failed'));

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
    });
  });

  describe('Infrastructure failures', () => {
    it('returns 503 for advisory lock failure', async () => {
      vi.mocked(transaction.$executeRaw).mockRejectedValue(
        new Error('Lock failed'),
      );

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );

      expect(repository.lockUsers).not.toHaveBeenCalled();
    });

    it('returns 503 for mutation failure', async () => {
      repository.assignRole.mockRejectedValue(new Error('Mutation failed'));

      await expect(service.assignRole(input)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );

      expect(sessionInvalidation.invalidate).not.toHaveBeenCalled();
    });

    it('sanitizes database errors', async () => {
      prisma.$transaction.mockRejectedValue(
        new Error('Sensitive connection details'),
      );

      await expect(service.assignRole(input)).rejects.toThrow(
        ROLE_MANAGEMENT_ERROR.UNAVAILABLE,
      );
    });
  });

  describe('Mandatory step-up authorization', () => {
    it('rejects missing authorization before opening a transaction', async () => {
      await expect(
        service.assignRole({
          ...input,
          authorization: '',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(repository.assignRole).not.toHaveBeenCalled();
    });

    it('binds assignment authorization to the exact operation', async () => {
      await service.assignRole(input);

      expect(consumeStepUpAuthorization).toHaveBeenCalledExactlyOnceWith(
        transaction,
        Buffer.alloc(32, 1),
        {
          actorUserId,
          actorSessionId,
          targetUserId,
          roleCode: input.roleCode,
          operation: StepUpOperation.ASSIGN_ROLE,
          authorization: input.authorization,
        },
      );
    });

    it('binds revocation authorization to the exact operation', async () => {
      await service.revokeRole(input);

      expect(consumeStepUpAuthorization).toHaveBeenCalledExactlyOnceWith(
        transaction,
        Buffer.alloc(32, 1),
        {
          actorUserId,
          actorSessionId,
          targetUserId,
          roleCode: input.roleCode,
          operation: StepUpOperation.REVOKE_ROLE,
          authorization: input.authorization,
        },
      );
    });

    it.each(['assignRole', 'revokeRole'] as const)(
      'prevents %s when authorization consumption fails',
      async (method) => {
        vi.mocked(consumeStepUpAuthorization).mockRejectedValue(
          new ForbiddenException(),
        );

        await expect(service[method](input)).rejects.toBeInstanceOf(
          ForbiddenException,
        );

        expect(repository.assignRole).not.toHaveBeenCalled();
        expect(repository.revokeRole).not.toHaveBeenCalled();
        expect(sessionInvalidation.invalidate).not.toHaveBeenCalled();
        expect(audit.recordRoleMutation).not.toHaveBeenCalled();
      },
    );
  });

  describe('effective permission boundaries', () => {
    it('rejects assigning a role outside actor permission authority', async () => {
      repository.findRole.mockResolvedValue({
        id: roleId,
        code: RoleCode.CONTENT_MANAGER,
        permissions: [
          {
            permission: {
              code: IDENTITY_PERMISSION.CURRICULUM_PUBLISH,
            },
          },
        ],
      });

      await expect(service.assignRole(input)).rejects.toThrow(
        ForbiddenException,
      );

      expect(repository.assignRole).not.toHaveBeenCalled();

      expect(consumeStepUpAuthorization).not.toHaveBeenCalled();

      expect(sessionInvalidation.invalidate).not.toHaveBeenCalled();
    });

    it('rejects revoking a role outside actor permission authority', async () => {
      repository.findRole.mockResolvedValue({
        id: roleId,
        code: RoleCode.CONTENT_MANAGER,
        permissions: [
          {
            permission: {
              code: IDENTITY_PERMISSION.CURRICULUM_PUBLISH,
            },
          },
        ],
      });

      await expect(service.revokeRole(input)).rejects.toThrow(
        ForbiddenException,
      );

      expect(repository.revokeRole).not.toHaveBeenCalled();

      expect(consumeStepUpAuthorization).not.toHaveBeenCalled();

      expect(sessionInvalidation.invalidate).not.toHaveBeenCalled();
    });

    it('protects non-admin targets with permissions outside actor authority', async () => {
      useAuthorizations(adminAuthorization, {
        roles: [RoleCode.CONTENT_MANAGER],
        permissions: [IDENTITY_PERMISSION.CURRICULUM_PUBLISH],
      });

      await expect(service.assignRole(input)).rejects.toThrow(
        ForbiddenException,
      );

      expect(repository.assignRole).not.toHaveBeenCalled();

      expect(consumeStepUpAuthorization).not.toHaveBeenCalled();
    });
  });

  describe('Guardian-managed child role protection', () => {
    it('rejects administrative role assignment to a child', async () => {
      findChildProfile.mockResolvedValue({
        userId: targetUserId,
      });

      await expect(service.assignRole(input)).rejects.toThrow(
        'Child accounts require a dedicated administration workflow',
      );

      expect(repository.assignRole).not.toHaveBeenCalled();

      expect(consumeStepUpAuthorization).not.toHaveBeenCalled();
    });

    it('fails closed when child profile lookup fails', async () => {
      findChildProfile.mockRejectedValue(
        new Error('Child profile lookup failed'),
      );

      await expect(service.assignRole(input)).rejects.toThrow();

      expect(repository.assignRole).not.toHaveBeenCalled();

      expect(consumeStepUpAuthorization).not.toHaveBeenCalled();
    });
  });

  describe('child-account role privacy', () => {
    it.each([
      [RoleCode.ADMIN],
      [RoleCode.SUPER_ADMIN],
      [RoleCode.ADMIN, RoleCode.PARENT],
      [RoleCode.SUPER_ADMIN, RoleCode.PARENT],
    ])(
      'protects child roles from administrative roles %j',
      async (...roles) => {
        useAuthorizations(
          {
            ...adminAuthorization,
            roles,
          },
          studentAuthorization,
        );

        vi.mocked(transaction.childProfile.findUnique).mockResolvedValue({
          userId: targetUserId,
        } as Awaited<ReturnType<typeof transaction.childProfile.findUnique>>);

        await expect(
          service.listUserRoles({
            actor,
            targetUserId,
          }),
        ).rejects.toBeInstanceOf(NotFoundException);

        expect(repository.listUserRoles).not.toHaveBeenCalled();
      },
    );

    it('preserves ordinary account role reads', async () => {
      useAuthorizations(superAdminAuthorization, studentAuthorization);

      vi.mocked(transaction.childProfile.findUnique).mockResolvedValue(null);

      repository.listUserRoles.mockResolvedValue([]);

      await expect(
        service.listUserRoles({
          actor,
          targetUserId,
        }),
      ).resolves.toEqual({
        userId: targetUserId,
        roles: [],
      });
    });

    it('fails closed when child classification cannot be loaded', async () => {
      useAuthorizations(superAdminAuthorization, studentAuthorization);

      vi.mocked(transaction.childProfile.findUnique).mockRejectedValue(
        new Error('Database unavailable'),
      );

      await expect(
        service.listUserRoles({
          actor,
          targetUserId,
        }),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);

      expect(repository.listUserRoles).not.toHaveBeenCalled();
    });
  });
});
