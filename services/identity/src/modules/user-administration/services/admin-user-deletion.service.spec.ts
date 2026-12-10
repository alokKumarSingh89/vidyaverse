import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RoleCode, UserStatus } from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import type { RoleManagementRepository } from '../../authorization/repositories/role-management.repository.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

import type { AccountLifecycleRepository } from '../repositories/account-lifecycle.repository.js';

import type { AdminUserDeletionRepository } from '../repositories/admin-user-deletion.repository.js';

import type { AdminActorAuthorizationService } from './admin-actor-authorization.service.js';

import { AdminUserDeletionService } from './admin-user-deletion.service.js';

describe('AdminUserDeletionService', () => {
  const actor = {
    userId: '00000000-0000-4000-8000-000000000001',
    sessionId: '00000000-0000-4000-8000-000000000002',
  };

  const targetUserId = '00000000-0000-4000-8000-000000000003';

  const input = {
    actor,
    targetUserId,
    reason: 'Account closure requested by user',
  };

  const target = {
    id: targetUserId,
    status: UserStatus.ACTIVE,
    deletedAt: null,
  };

  const findChildProfile = vi.fn();

  const transaction = {
    childProfile: {
      findUnique: findChildProfile,
    },
    $executeRaw: vi.fn(),
    user: {
      findUnique: vi.fn(),
    },
    accountLifecycleAuditEvent: {
      create: vi.fn(),
    },
  };

  const prisma = {
    $transaction: vi.fn(),
  };

  const roles = {
    lockUsers: vi.fn(),
    resolveAuthorization: vi.fn(),
  };

  const lifecycle = {
    countOtherEligibleSuperAdmins: vi.fn(),
  };

  const repository = {
    markDeleted: vi.fn(),
    revokeAuthentication: vi.fn(),
  };

  const authorization = {
    authorizeEffective: vi.fn(),
  };

  const service = new AdminUserDeletionService(
    prisma as unknown as PrismaService,
    roles as unknown as RoleManagementRepository,
    lifecycle as unknown as AccountLifecycleRepository,
    repository as unknown as AdminUserDeletionRepository,
    authorization as unknown as AdminActorAuthorizationService,
  );

  beforeEach(() => {
    vi.resetAllMocks();

    findChildProfile.mockResolvedValue(null);


    prisma.$transaction.mockImplementation(
      async (callback: (tx: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    );

    transaction.$executeRaw.mockResolvedValue(1);

    roles.lockUsers.mockResolvedValue([]);

    transaction.user.findUnique.mockResolvedValue(target);

    authorization.authorizeEffective.mockResolvedValue({
      roles: [RoleCode.ADMIN],
      permissions: [IDENTITY_PERMISSION.USER_DELETE],
    });

    roles.resolveAuthorization.mockResolvedValue({
      roles: [RoleCode.STUDENT],
      permissions: [IDENTITY_PERMISSION.LEARNING_ACCESS],
    });

    lifecycle.countOtherEligibleSuperAdmins.mockResolvedValue(1);

    repository.markDeleted.mockResolvedValue(true);

    repository.revokeAuthentication.mockResolvedValue(2);

    transaction.accountLifecycleAuditEvent.create.mockResolvedValue({
      id: 'audit-id',
    });
  });

  it('requires independent deletion permission', async () => {
    await service.delete(input);

    expect(authorization.authorizeEffective).toHaveBeenCalledWith(
      transaction,
      actor,
      IDENTITY_PERMISSION.USER_DELETE,
    );
  });

  it('locks actor and target accounts', async () => {
    await service.delete(input);

    expect(roles.lockUsers).toHaveBeenCalledWith(
      transaction,
      actor.userId,
      targetUserId,
    );
  });

  it('persists deletion metadata', async () => {
    await service.delete(input);

    expect(repository.markDeleted).toHaveBeenCalledWith(transaction, {
      deletionSource: 'ADMINISTRATION',
      userId: targetUserId,
      actorUserId: actor.userId,
      reason: input.reason,
      deletedAt: expect.any(Date),
      previousStatus: UserStatus.ACTIVE,
    });
  });

  it('revokes authentication within the transaction', async () => {
    await service.delete(input);

    expect(repository.revokeAuthentication).toHaveBeenCalledWith(
      transaction,
      targetUserId,
      expect.any(Date),
    );
  });

  it('returns the deletion result', async () => {
    await expect(service.delete(input)).resolves.toEqual({
      success: true,
      userId: targetUserId,
      status: UserStatus.DEACTIVATED,
      deletedAt: expect.any(String),
      changed: true,
      revokedSessions: 2,
    });
  });

  it('records deletion audit history', async () => {
    await service.delete(input);

    expect(transaction.accountLifecycleAuditEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'ACCOUNT_DELETED',
          actorUserId: actor.userId,
          actorSessionId: actor.sessionId,
          targetUserId,
          previousStatus: UserStatus.ACTIVE,
          resultingStatus: UserStatus.DEACTIVATED,
          changed: true,
          revokedSessions: 2,
        }),
      }),
    );
  });

  it('rejects missing deletion permission', async () => {
    authorization.authorizeEffective.mockRejectedValue(
      new ForbiddenException(),
    );

    await expect(service.delete(input)).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    expect(repository.markDeleted).not.toHaveBeenCalled();
  });

  it('rejects administrative self-deletion', async () => {
    await expect(
      service.delete({
        ...input,
        targetUserId: actor.userId,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(repository.markDeleted).not.toHaveBeenCalled();
  });

  it.each([RoleCode.ADMIN, RoleCode.SUPER_ADMIN])(
    'protects %s from ordinary Admin',
    async (role) => {
      roles.resolveAuthorization.mockResolvedValue({
        roles: [role],
        permissions: [],
      });

      await expect(service.delete(input)).rejects.toBeInstanceOf(
        ForbiddenException,
      );

      expect(repository.markDeleted).not.toHaveBeenCalled();
    },
  );

  it('protects higher effective privileges', async () => {
    roles.resolveAuthorization.mockResolvedValue({
      roles: [RoleCode.CONTENT_MANAGER],
      permissions: [IDENTITY_PERMISSION.CURRICULUM_PUBLISH],
    });

    await expect(service.delete(input)).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    expect(repository.markDeleted).not.toHaveBeenCalled();
  });

  it('protects the last eligible Super Admin', async () => {
    authorization.authorizeEffective.mockResolvedValue({
      roles: [RoleCode.SUPER_ADMIN],
      permissions: [IDENTITY_PERMISSION.USER_DELETE],
    });

    roles.resolveAuthorization.mockResolvedValue({
      roles: [RoleCode.SUPER_ADMIN],
      permissions: [],
    });

    lifecycle.countOtherEligibleSuperAdmins.mockResolvedValue(0);

    await expect(service.delete(input)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(repository.markDeleted).not.toHaveBeenCalled();
  });

  it('allows deletion when another eligible Super Admin exists', async () => {
    authorization.authorizeEffective.mockResolvedValue({
      roles: [RoleCode.SUPER_ADMIN],
      permissions: [IDENTITY_PERMISSION.USER_DELETE],
    });

    roles.resolveAuthorization.mockResolvedValue({
      roles: [RoleCode.SUPER_ADMIN],
      permissions: [],
    });

    lifecycle.countOtherEligibleSuperAdmins.mockResolvedValue(1);

    await expect(service.delete(input)).resolves.toMatchObject({
      success: true,
      changed: true,
    });
  });

  it('returns not found for unknown accounts', async () => {
    transaction.user.findUnique.mockResolvedValue(null);

    await expect(service.delete(input)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('preserves the original deletion timestamp', async () => {
    const deletedAt = new Date('2026-01-01T00:00:00Z');

    transaction.user.findUnique.mockResolvedValue({
      ...target,
      status: UserStatus.DEACTIVATED,
      deletedAt,
    });

    await expect(service.delete(input)).resolves.toMatchObject({
      changed: false,
      revokedSessions: 0,
      deletedAt: deletedAt.toISOString(),
    });

    expect(repository.markDeleted).not.toHaveBeenCalled();

    expect(repository.revokeAuthentication).not.toHaveBeenCalled();
  });

  it('rejects a failed conditional deletion', async () => {
    repository.markDeleted.mockResolvedValue(false);

    await expect(service.delete(input)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(repository.revokeAuthentication).not.toHaveBeenCalled();
  });

  it('does not report success if revocation fails', async () => {
    repository.revokeAuthentication.mockRejectedValue(
      new Error('Revocation unavailable'),
    );

    await expect(service.delete(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );

    expect(
      transaction.accountLifecycleAuditEvent.create,
    ).not.toHaveBeenCalled();
  });

  it('does not report success if audit persistence fails', async () => {
    transaction.accountLifecycleAuditEvent.create.mockRejectedValue(
      new Error('Audit unavailable'),
    );

    await expect(service.delete(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  describe('Guardian-managed child protection', () => {
    it('rejects a child target before administrative delete', async () => {
      findChildProfile.mockResolvedValue({
        userId: targetUserId,
      });

      await expect(
        service.delete(input),
      ).rejects.toThrow(
        'Child accounts require a dedicated administration workflow',
      );

      expect(repository.markDeleted).not.toHaveBeenCalled();
    });

    it('fails closed when child protection lookup fails', async () => {
      findChildProfile.mockRejectedValue(
        new Error('Child profile lookup failed'),
      );

      await expect(
        service.delete(input),
      ).rejects.toThrow();

      expect(repository.markDeleted).not.toHaveBeenCalled();
    });
  });
});
