import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RoleCode, UserStatus } from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import type { RoleManagementRepository } from '../../authorization/repositories/role-management.repository.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

import type { AccountLifecycleRepository } from '../repositories/account-lifecycle.repository.js';

import type { AdminActorAuthorizationService } from './admin-actor-authorization.service.js';

import type { AccountLifecycleAuditService } from './account-lifecycle-audit.service.js';

import { AccountLifecycleService } from './account-lifecycle.service.js';

describe('AccountLifecycleService', () => {
  const actor = {
    userId: '11111111-1111-4111-8111-111111111111',
    sessionId: '22222222-2222-4222-8222-222222222222',
  };

  const targetUserId = '33333333-3333-4333-8333-333333333333';

  const input = {
    actor,
    targetUserId,
    reason: 'Account security investigation',
  };

  const actorUser = {
    id: actor.userId,
    status: UserStatus.ACTIVE,
    emailVerifiedAt: new Date(),
  };

  const targetUser = {
    id: targetUserId,
    status: UserStatus.ACTIVE,
    emailVerifiedAt: new Date(),
  };

  const findChildProfile = vi.fn();

  const transaction = {
    childProfile: {
      findUnique: findChildProfile,
    },
    $executeRaw: vi.fn(),
  };

  const prisma = {
    $transaction: vi.fn(),
  };

  const roleRepository = {
    lockUsers: vi.fn(),
    resolveAuthorization: vi.fn(),
  };

  const repository = {
    suspendAccount: vi.fn(),
    countOtherEligibleSuperAdmins: vi.fn(),
    revokeSessions: vi.fn(),
    revokePasswordResetTokens: vi.fn(),
  };

  const actorAuthorization = {
    authorize: vi.fn(),
  };

  const audit = {
    recordSuspension: vi.fn(),
  };

  function mockCurrentActorAuthorization() {
    const resolveTarget =
      roleRepository.resolveAuthorization.getMockImplementation();

    const authorizeActor = actorAuthorization.authorize.getMockImplementation();

    roleRepository.resolveAuthorization.mockImplementation(
      async (transaction, userId) => {
        if (userId === actor.userId) {
          const roles = await authorizeActor?.(
            transaction,
            actor,
            IDENTITY_PERMISSION.USER_SUSPEND,
          );

          return {
            roles,
            permissions: Object.values(IDENTITY_PERMISSION),
          };
        }

        return resolveTarget?.(transaction, userId);
      },
    );
  }

  const lifecycleService = new AccountLifecycleService(
    prisma as unknown as PrismaService,
    roleRepository as unknown as RoleManagementRepository,
    repository as unknown as AccountLifecycleRepository,
    actorAuthorization as unknown as AdminActorAuthorizationService,
    audit as unknown as AccountLifecycleAuditService,
  );

  const service = {
    suspend: (input: Parameters<typeof lifecycleService.suspend>[0]) => {
      mockCurrentActorAuthorization();
      return lifecycleService.suspend(input);
    },
  };

  beforeEach(() => {
    vi.resetAllMocks();

    findChildProfile.mockResolvedValue(null);


    prisma.$transaction.mockImplementation(async (callback) =>
      callback(transaction),
    );

    transaction.$executeRaw.mockResolvedValue(0);

    roleRepository.lockUsers.mockResolvedValue([actorUser, targetUser]);

    roleRepository.resolveAuthorization.mockResolvedValue({
      roles: [RoleCode.STUDENT],
      permissions: [],
    });

    actorAuthorization.authorize.mockResolvedValue([RoleCode.ADMIN]);

    repository.suspendAccount.mockResolvedValue(true);

    repository.countOtherEligibleSuperAdmins.mockResolvedValue(1);

    repository.revokeSessions.mockResolvedValue(3);

    repository.revokePasswordResetTokens.mockResolvedValue(1);

    audit.recordSuspension.mockResolvedValue(undefined);
  });

  it('suspends an active account', async () => {
    await expect(service.suspend(input)).resolves.toEqual({
      success: true,
      userId: targetUserId,
      previousStatus: UserStatus.ACTIVE,
      status: UserStatus.SUSPENDED,
      changed: true,
      revokedSessions: 3,
    });
  });

  it('requires USER_SUSPEND permission', async () => {
    await service.suspend(input);

    expect(actorAuthorization.authorize).toHaveBeenCalledWith(
      transaction,
      actor,
      IDENTITY_PERMISSION.USER_SUSPEND,
    );
  });

  it('locks actor and target accounts', async () => {
    await service.suspend(input);

    expect(roleRepository.lockUsers).toHaveBeenCalledWith(
      transaction,
      actor.userId,
      targetUserId,
    );
  });

  it('acquires the shared authorization lock first', async () => {
    await service.suspend(input);

    expect(transaction.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
      roleRepository.lockUsers.mock.invocationCallOrder[0],
    );
  });

  it('revokes target sessions', async () => {
    await service.suspend(input);

    expect(repository.revokeSessions).toHaveBeenCalledWith(
      transaction,
      targetUserId,
    );
  });

  it('revokes outstanding password reset tokens', async () => {
    await service.suspend(input);

    expect(repository.revokePasswordResetTokens).toHaveBeenCalledWith(
      transaction,
      targetUserId,
    );
  });

  it('persists the lifecycle audit event', async () => {
    const result = await service.suspend(input);

    expect(audit.recordSuspension).toHaveBeenCalledWith(
      transaction,
      input,
      result,
    );
  });

  it('records normalized reasons', async () => {
    await service.suspend({
      ...input,
      reason: '  Account security investigation  ',
    });

    expect(audit.recordSuspension).toHaveBeenCalledWith(
      transaction,
      input,
      expect.any(Object),
    );
  });

  it('rejects invalid reasons before opening a transaction', async () => {
    await expect(
      service.suspend({
        ...input,
        reason: 'short',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects invalid target identifiers', async () => {
    await expect(
      service.suspend({
        ...input,
        targetUserId: 'invalid',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('returns 404 for missing target accounts', async () => {
    roleRepository.lockUsers.mockResolvedValue([actorUser]);

    await expect(service.suspend(input)).rejects.toBeInstanceOf(
      NotFoundException,
    );

    expect(repository.suspendAccount).not.toHaveBeenCalled();
  });

  it('prevents self-suspension', async () => {
    await expect(
      service.suspend({
        ...input,
        targetUserId: actor.userId,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(repository.suspendAccount).not.toHaveBeenCalled();
  });

  it.each([RoleCode.ADMIN, RoleCode.SUPER_ADMIN])(
    'prevents ADMIN from suspending %s',
    async (role) => {
      roleRepository.resolveAuthorization.mockResolvedValue({
        roles: [role],
        permissions: [],
      });

      await expect(service.suspend(input)).rejects.toBeInstanceOf(
        ForbiddenException,
      );

      expect(repository.suspendAccount).not.toHaveBeenCalled();
    },
  );

  it('allows SUPER_ADMIN to suspend ADMIN', async () => {
    actorAuthorization.authorize.mockResolvedValue([RoleCode.SUPER_ADMIN]);

    roleRepository.resolveAuthorization.mockResolvedValue({
      roles: [RoleCode.ADMIN],
      permissions: [],
    });

    await expect(service.suspend(input)).resolves.toMatchObject({
      changed: true,
    });
  });

  it('protects the last eligible SUPER_ADMIN', async () => {
    actorAuthorization.authorize.mockResolvedValue([RoleCode.SUPER_ADMIN]);

    roleRepository.resolveAuthorization.mockResolvedValue({
      roles: [RoleCode.SUPER_ADMIN],
      permissions: [],
    });

    repository.countOtherEligibleSuperAdmins.mockResolvedValue(0);

    await expect(service.suspend(input)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(repository.suspendAccount).not.toHaveBeenCalled();
  });

  it('allows SUPER_ADMIN suspension when another eligible administrator exists', async () => {
    actorAuthorization.authorize.mockResolvedValue([RoleCode.SUPER_ADMIN]);

    roleRepository.resolveAuthorization.mockResolvedValue({
      roles: [RoleCode.SUPER_ADMIN],
      permissions: [],
    });

    await expect(service.suspend(input)).resolves.toMatchObject({
      changed: true,
    });

    expect(repository.countOtherEligibleSuperAdmins).toHaveBeenCalledWith(
      transaction,
      targetUserId,
    );
  });

  it('handles repeated suspension without changing account state', async () => {
    roleRepository.lockUsers.mockResolvedValue([
      actorUser,
      {
        ...targetUser,
        status: UserStatus.SUSPENDED,
      },
    ]);

    await expect(service.suspend(input)).resolves.toMatchObject({
      changed: false,
      revokedSessions: 0,
      previousStatus: UserStatus.SUSPENDED,
      status: UserStatus.SUSPENDED,
    });

    expect(repository.suspendAccount).not.toHaveBeenCalled();

    expect(repository.revokeSessions).not.toHaveBeenCalled();

    expect(repository.revokePasswordResetTokens).not.toHaveBeenCalled();

    expect(audit.recordSuspension).toHaveBeenCalledTimes(1);
  });

  it.each([UserStatus.PENDING_VERIFICATION, UserStatus.DEACTIVATED])(
    'rejects invalid transition from %s',
    async (status) => {
      roleRepository.lockUsers.mockResolvedValue([
        actorUser,
        {
          ...targetUser,
          status,
        },
      ]);

      await expect(service.suspend(input)).rejects.toBeInstanceOf(
        ConflictException,
      );

      expect(repository.suspendAccount).not.toHaveBeenCalled();
    },
  );

  it('rejects a failed conditional update', async () => {
    repository.suspendAccount.mockResolvedValue(false);

    await expect(service.suspend(input)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(repository.revokeSessions).not.toHaveBeenCalled();
  });

  it.each([new UnauthorizedException(), new ForbiddenException()])(
    'preserves actor authorization failures',
    async (error) => {
      actorAuthorization.authorize.mockRejectedValue(error);

      await expect(service.suspend(input)).rejects.toBe(error);

      expect(repository.suspendAccount).not.toHaveBeenCalled();
    },
  );

  it('fails closed on session revocation errors', async () => {
    repository.revokeSessions.mockRejectedValue(
      new Error('Sensitive database error'),
    );

    await expect(service.suspend(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );

    expect(audit.recordSuspension).not.toHaveBeenCalled();
  });

  it('fails closed on password reset token revocation errors', async () => {
    repository.revokePasswordResetTokens.mockRejectedValue(
      new Error('Database error'),
    );

    await expect(service.suspend(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );

    expect(audit.recordSuspension).not.toHaveBeenCalled();
  });

  it('propagates audit failure through the transaction', async () => {
    audit.recordSuspension.mockRejectedValue(
      new Error('Audit database failure'),
    );

    await expect(service.suspend(input)).rejects.toThrow(
      'User administration temporarily unavailable',
    );
  });

  it('uses bounded transaction settings', async () => {
    await service.suspend(input);

    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'ReadCommitted',
      maxWait: 5000,
      timeout: 10000,
    });
  });

  it('rejects targets outside actor effective permissions', async () => {
    roleRepository.resolveAuthorization.mockResolvedValue({
      roles: [RoleCode.CONTENT_MANAGER],
      permissions: ['test.permission.outside.actor.authority'],
    });

    await expect(service.suspend(input)).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    expect(repository.suspendAccount).not.toHaveBeenCalled();

    expect(audit.recordSuspension).not.toHaveBeenCalled();
  });

  describe('Guardian-managed child protection', () => {
    it('rejects a child target before administrative suspend', async () => {
      findChildProfile.mockResolvedValue({
        userId: targetUserId,
      });

      await expect(
        service.suspend(input),
      ).rejects.toThrow(
        'Child accounts require a dedicated administration workflow',
      );

      expect(repository.suspendAccount).not.toHaveBeenCalled();
    });

    it('fails closed when child protection lookup fails', async () => {
      findChildProfile.mockRejectedValue(
        new Error('Child profile lookup failed'),
      );

      await expect(
        service.suspend(input),
      ).rejects.toThrow();

      expect(repository.suspendAccount).not.toHaveBeenCalled();
    });
  });
});
