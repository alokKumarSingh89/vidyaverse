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

import type { AdminActorAuthorizationService } from './admin-actor-authorization.service.js';

import { AdminUserUpdateService } from './admin-user-update.service.js';

describe('AdminUserUpdateService', () => {
  const actor = {
    userId: '00000000-0000-4000-8000-000000000001',
    sessionId: '00000000-0000-4000-8000-000000000002',
  };

  const targetUserId = '00000000-0000-4000-8000-000000000003';

  const target = {
    id: targetUserId,
    displayName: 'Old Name',
    status: UserStatus.ACTIVE,
    deletedAt: null,
  };

  const input = {
    actor,
    targetUserId,
    body: {
      displayName: ' Updated Name ',
      reason: 'Correct account display name',
    },
  };

  const findChildProfile = vi.fn();

  const transaction = {
    childProfile: {
      findUnique: findChildProfile,
    },
    $executeRaw: vi.fn(),
    user: {
      findUnique: vi.fn(),
      updateMany: vi.fn(),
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

  const authorization = {
    authorizeEffective: vi.fn(),
  };

  const service = new AdminUserUpdateService(
    prisma as unknown as PrismaService,
    roles as unknown as RoleManagementRepository,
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

    authorization.authorizeEffective.mockResolvedValue({
      roles: [RoleCode.ADMIN],
      permissions: [IDENTITY_PERMISSION.USER_UPDATE],
    });

    roles.resolveAuthorization.mockResolvedValue({
      roles: [RoleCode.STUDENT],
      permissions: [
        IDENTITY_PERMISSION.PROFILE_READ_SELF,
        IDENTITY_PERMISSION.LEARNING_ACCESS,
      ],
    });

    transaction.user.findUnique.mockResolvedValue(target);

    transaction.user.updateMany.mockResolvedValue({
      count: 1,
    });

    transaction.accountLifecycleAuditEvent.create.mockResolvedValue({
      id: 'audit-id',
    });
  });

  it('requires independent update permission', async () => {
    await service.update(input);

    expect(authorization.authorizeEffective).toHaveBeenCalledWith(
      transaction,
      actor,
      IDENTITY_PERMISSION.USER_UPDATE,
    );
  });

  it('locks actor and target users', async () => {
    await service.update(input);

    expect(roles.lockUsers).toHaveBeenCalledWith(
      transaction,
      actor.userId,
      targetUserId,
    );
  });

  it('updates only the display name', async () => {
    await service.update(input);

    expect(transaction.user.updateMany).toHaveBeenCalledWith({
      where: {
        id: targetUserId,
        deletedAt: null,
      },
      data: {
        displayName: 'Updated Name',
      },
    });
  });

  it('returns a safe response', async () => {
    await expect(service.update(input)).resolves.toEqual({
      success: true,
      userId: targetUserId,
      displayName: 'Updated Name',
      status: UserStatus.ACTIVE,
      changed: true,
    });
  });

  it('records transactional audit history', async () => {
    await service.update(input);

    expect(transaction.accountLifecycleAuditEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'ACCOUNT_UPDATED',
          actorUserId: actor.userId,
          actorSessionId: actor.sessionId,
          targetUserId,
          changed: true,
          revokedSessions: 0,
        }),
      }),
    );
  });

  it('rejects missing update permission', async () => {
    authorization.authorizeEffective.mockRejectedValue(
      new ForbiddenException(),
    );

    await expect(service.update(input)).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    expect(transaction.user.updateMany).not.toHaveBeenCalled();
  });

  it('rejects administrative self-editing', async () => {
    await expect(
      service.update({
        ...input,
        targetUserId: actor.userId,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(transaction.user.updateMany).not.toHaveBeenCalled();
  });

  it.each([RoleCode.ADMIN, RoleCode.SUPER_ADMIN])(
    'protects %s accounts from ordinary Admin',
    async (role) => {
      roles.resolveAuthorization.mockResolvedValue({
        roles: [role],
        permissions: [],
      });

      await expect(service.update(input)).rejects.toBeInstanceOf(
        ForbiddenException,
      );

      expect(transaction.user.updateMany).not.toHaveBeenCalled();
    },
  );

  it('enforces effective permission boundaries', async () => {
    roles.resolveAuthorization.mockResolvedValue({
      roles: [RoleCode.CONTENT_MANAGER],
      permissions: [IDENTITY_PERMISSION.CURRICULUM_PUBLISH],
    });

    await expect(service.update(input)).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    expect(transaction.user.updateMany).not.toHaveBeenCalled();
  });

  it('allows Super Admin to edit an eligible Admin', async () => {
    authorization.authorizeEffective.mockResolvedValue({
      roles: [RoleCode.SUPER_ADMIN],
      permissions: [IDENTITY_PERMISSION.USER_UPDATE],
    });

    roles.resolveAuthorization.mockResolvedValue({
      roles: [RoleCode.ADMIN],
      permissions: [IDENTITY_PERMISSION.CURRICULUM_PUBLISH],
    });

    await expect(service.update(input)).resolves.toMatchObject({
      success: true,
      changed: true,
    });
  });

  it('rejects deleted accounts', async () => {
    transaction.user.findUnique.mockResolvedValue({
      ...target,
      deletedAt: new Date(),
    });

    await expect(service.update(input)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(transaction.user.updateMany).not.toHaveBeenCalled();
  });

  it('returns not found for an unknown account', async () => {
    transaction.user.findUnique.mockResolvedValue(null);

    await expect(service.update(input)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('handles an unchanged display name', async () => {
    transaction.user.findUnique.mockResolvedValue({
      ...target,
      displayName: 'Updated Name',
    });

    await expect(service.update(input)).resolves.toMatchObject({
      changed: false,
    });

    expect(transaction.user.updateMany).not.toHaveBeenCalled();
  });

  it('rejects an unsuccessful conditional update', async () => {
    transaction.user.updateMany.mockResolvedValue({
      count: 0,
    });

    await expect(service.update(input)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(
      transaction.accountLifecycleAuditEvent.create,
    ).not.toHaveBeenCalled();
  });

  it('does not report success when audit persistence fails', async () => {
    transaction.accountLifecycleAuditEvent.create.mockRejectedValue(
      new Error('Database unavailable'),
    );

    await expect(service.update(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  describe('Guardian-managed child protection', () => {
    it('rejects a child target before administrative update', async () => {
      findChildProfile.mockResolvedValue({
        userId: targetUserId,
      });

      await expect(
        service.update(input),
      ).rejects.toThrow(
        'Child accounts require a dedicated administration workflow',
      );

      expect(transaction.user.updateMany).not.toHaveBeenCalled();
    });

    it('fails closed when child protection lookup fails', async () => {
      findChildProfile.mockRejectedValue(
        new Error('Child profile lookup failed'),
      );

      await expect(
        service.update(input),
      ).rejects.toThrow();

      expect(transaction.user.updateMany).not.toHaveBeenCalled();
    });
  });
});
