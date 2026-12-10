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

import type { AdminUserRestorationRepository } from '../repositories/admin-user-restoration.repository.js';

import type { AdminActorAuthorizationService } from './admin-actor-authorization.service.js';

import { AdminUserRestorationService } from './admin-user-restoration.service.js';

describe('AdminUserRestorationService', () => {
  const actor = {
    userId: '00000000-0000-4000-8000-000000000001',
    sessionId: '00000000-0000-4000-8000-000000000002',
  };

  const targetUserId = '00000000-0000-4000-8000-000000000003';

  const deletedAt = new Date('2026-01-01T00:00:00Z');

  const input = {
    actor,
    targetUserId,
    reason: 'Account closure request withdrawn',
  };

  const target = {
    id: targetUserId,
    email: 'learner@example.test',
    emailVerifiedAt: new Date('2025-12-01T00:00:00Z'),
    status: UserStatus.DEACTIVATED,
    deletedAt,
    statusBeforeDeletion: UserStatus.ACTIVE,
    credential: {
      id: 'credential-id',
    },
  };

  const findChildProfile = vi.fn();

  const transaction = {
    childProfile: {
      findUnique: findChildProfile,
    },
    $executeRaw: vi.fn(),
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

  const repository = {
    findTarget: vi.fn(),
    restore: vi.fn(),
  };

  const authorization = {
    authorizeEffective: vi.fn(),
  };

  const service = new AdminUserRestorationService(
    prisma as unknown as PrismaService,
    roles as unknown as RoleManagementRepository,
    repository as unknown as AdminUserRestorationRepository,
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
      permissions: [IDENTITY_PERMISSION.USER_RESTORE],
    });

    roles.resolveAuthorization.mockResolvedValue({
      roles: [RoleCode.STUDENT],
      permissions: [IDENTITY_PERMISSION.LEARNING_ACCESS],
    });

    repository.findTarget.mockResolvedValue(target);

    repository.restore.mockResolvedValue(true);

    transaction.accountLifecycleAuditEvent.create.mockResolvedValue({
      id: 'audit-id',
    });
  });

  it('requires independent restoration permission', async () => {
    await service.restore(input);

    expect(authorization.authorizeEffective).toHaveBeenCalledWith(
      transaction,
      actor,
      IDENTITY_PERMISSION.USER_RESTORE,
    );
  });

  it('locks actor and target accounts', async () => {
    await service.restore(input);

    expect(roles.lockUsers).toHaveBeenCalledWith(
      transaction,
      actor.userId,
      targetUserId,
    );
  });

  it('restores an eligible active account', async () => {
    await expect(service.restore(input)).resolves.toEqual({
      success: true,
      userId: targetUserId,
      previousStatus: UserStatus.DEACTIVATED,
      status: UserStatus.ACTIVE,
      deletedAt: null,
      changed: true,
      verificationRequired: false,
    });

    expect(repository.restore).toHaveBeenCalledWith(transaction, {
      userId: targetUserId,
      deletedAt,
      status: UserStatus.ACTIVE,
    });
  });

  it('records restoration audit history', async () => {
    await service.restore(input);

    expect(transaction.accountLifecycleAuditEvent.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'ACCOUNT_RESTORED',
          actorUserId: actor.userId,
          actorSessionId: actor.sessionId,
          targetUserId,
          previousStatus: UserStatus.DEACTIVATED,
          resultingStatus: UserStatus.ACTIVE,
          reason: input.reason,
          changed: true,
          revokedSessions: 0,
        }),
      }),
    );
  });

  it('rejects missing restoration permission', async () => {
    authorization.authorizeEffective.mockRejectedValue(
      new ForbiddenException(),
    );

    await expect(service.restore(input)).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    expect(repository.restore).not.toHaveBeenCalled();
  });

  it('rejects administrative self-restoration', async () => {
    await expect(
      service.restore({
        ...input,
        targetUserId: actor.userId,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(repository.restore).not.toHaveBeenCalled();
  });

  it.each([RoleCode.ADMIN, RoleCode.SUPER_ADMIN])(
    'protects %s from ordinary Admin',
    async (role) => {
      roles.resolveAuthorization.mockResolvedValue({
        roles: [role],
        permissions: [],
      });

      await expect(service.restore(input)).rejects.toBeInstanceOf(
        ForbiddenException,
      );

      expect(repository.restore).not.toHaveBeenCalled();
    },
  );

  it('protects higher effective privileges', async () => {
    roles.resolveAuthorization.mockResolvedValue({
      roles: [RoleCode.CONTENT_MANAGER],
      permissions: [IDENTITY_PERMISSION.CURRICULUM_PUBLISH],
    });

    await expect(service.restore(input)).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    expect(repository.restore).not.toHaveBeenCalled();
  });

  it('allows Super Admin to restore an eligible Admin', async () => {
    authorization.authorizeEffective.mockResolvedValue({
      roles: [RoleCode.SUPER_ADMIN],
      permissions: [IDENTITY_PERMISSION.USER_RESTORE],
    });

    roles.resolveAuthorization.mockResolvedValue({
      roles: [RoleCode.ADMIN],
      permissions: [IDENTITY_PERMISSION.CURRICULUM_PUBLISH],
    });

    await expect(service.restore(input)).resolves.toMatchObject({
      changed: true,
      status: UserStatus.ACTIVE,
    });
  });

  it('returns not found for unknown accounts', async () => {
    repository.findTarget.mockResolvedValue(null);

    await expect(service.restore(input)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('preserves a previously suspended account', async () => {
    repository.findTarget.mockResolvedValue({
      ...target,
      statusBeforeDeletion: UserStatus.SUSPENDED,
    });

    await expect(service.restore(input)).resolves.toMatchObject({
      status: UserStatus.SUSPENDED,
    });
  });

  it('requires verification for restored pending accounts', async () => {
    repository.findTarget.mockResolvedValue({
      ...target,
      statusBeforeDeletion: UserStatus.PENDING_VERIFICATION,
      emailVerifiedAt: null,
      credential: null,
    });

    await expect(service.restore(input)).resolves.toMatchObject({
      status: UserStatus.PENDING_VERIFICATION,
      verificationRequired: true,
    });
  });

  it('does not activate accounts with unknown previous status', async () => {
    repository.findTarget.mockResolvedValue({
      ...target,
      statusBeforeDeletion: null,
    });

    await expect(service.restore(input)).resolves.toMatchObject({
      status: UserStatus.DEACTIVATED,
    });
  });

  it('does not activate accounts without credentials', async () => {
    repository.findTarget.mockResolvedValue({
      ...target,
      credential: null,
    });

    await expect(service.restore(input)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(repository.restore).not.toHaveBeenCalled();
  });

  it('rejects inconsistent deleted account status', async () => {
    repository.findTarget.mockResolvedValue({
      ...target,
      status: UserStatus.ACTIVE,
    });

    await expect(service.restore(input)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('handles repeated restoration without another mutation', async () => {
    repository.findTarget.mockResolvedValue({
      ...target,
      deletedAt: null,
      status: UserStatus.ACTIVE,
      statusBeforeDeletion: null,
    });

    await expect(service.restore(input)).resolves.toMatchObject({
      changed: false,
      status: UserStatus.ACTIVE,
    });

    expect(repository.restore).not.toHaveBeenCalled();
  });

  it('rejects unsuccessful conditional restoration', async () => {
    repository.restore.mockResolvedValue(false);

    await expect(service.restore(input)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(
      transaction.accountLifecycleAuditEvent.create,
    ).not.toHaveBeenCalled();
  });

  it('does not report success if audit persistence fails', async () => {
    transaction.accountLifecycleAuditEvent.create.mockRejectedValue(
      new Error('Audit unavailable'),
    );

    await expect(service.restore(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  describe('Guardian-managed child protection', () => {
    it('rejects a child target before administrative restore', async () => {
      findChildProfile.mockResolvedValue({
        userId: targetUserId,
      });

      await expect(
        service.restore(input),
      ).rejects.toThrow(
        'Child accounts require a dedicated administration workflow',
      );

      expect(repository.restore).not.toHaveBeenCalled();
    });

    it('fails closed when child protection lookup fails', async () => {
      findChildProfile.mockRejectedValue(
        new Error('Child profile lookup failed'),
      );

      await expect(
        service.restore(input),
      ).rejects.toThrow();

      expect(repository.restore).not.toHaveBeenCalled();
    });
  });
});
