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

import type { AccountReactivationRepository } from '../repositories/account-reactivation.repository.js';

import type { AdminActorAuthorizationService } from './admin-actor-authorization.service.js';

import type { AccountLifecycleAuditService } from './account-lifecycle-audit.service.js';

import { AccountReactivationService } from './account-reactivation.service.js';

describe('AccountReactivationService', () => {
  const actor = {
    userId: '11111111-1111-4111-8111-111111111111',
    sessionId: '22222222-2222-4222-8222-222222222222',
  };

  const targetUserId = '33333333-3333-4333-8333-333333333333';

  const input = {
    actor,
    targetUserId,
    reason: 'Account investigation completed',
  };

  const actorUser = {
    id: actor.userId,
    status: UserStatus.ACTIVE,
    emailVerifiedAt: new Date(),
  };

  const targetUser = {
    id: targetUserId,
    status: UserStatus.SUSPENDED,
    emailVerifiedAt: new Date(),
  };

  const findChildProfile = vi.fn();

  const transaction = {
    childProfile: {
      findUnique: findChildProfile,
    },
    $executeRaw: vi.fn(),
    session: {
      updateMany: vi.fn(),
      create: vi.fn(),
    },
  };

  const prisma = {
    $transaction: vi.fn(),
  };

  const roleRepository = {
    lockUsers: vi.fn(),
    resolveAuthorization: vi.fn(),
  };

  const repository = {
    getEligibility: vi.fn(),
    reactivateAccount: vi.fn(),
  };

  const actorAuthorization = {
    authorize: vi.fn(),
  };

  const audit = {
    recordReactivation: vi.fn(),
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
            IDENTITY_PERMISSION.USER_REACTIVATE,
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

  const lifecycleService = new AccountReactivationService(
    prisma as unknown as PrismaService,
    roleRepository as unknown as RoleManagementRepository,
    repository as unknown as AccountReactivationRepository,
    actorAuthorization as unknown as AdminActorAuthorizationService,
    audit as unknown as AccountLifecycleAuditService,
  );

  const service = {
    reactivate: (input: Parameters<typeof lifecycleService.reactivate>[0]) => {
      mockCurrentActorAuthorization();
      return lifecycleService.reactivate(input);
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

    repository.getEligibility.mockResolvedValue({
      emailVerifiedAt: new Date(),
      hasCredential: true,
    });

    repository.reactivateAccount.mockResolvedValue(true);

    audit.recordReactivation.mockResolvedValue(undefined);
  });

  it('reactivates an eligible suspended account', async () => {
    await expect(service.reactivate(input)).resolves.toEqual({
      success: true,
      userId: targetUserId,
      previousStatus: UserStatus.SUSPENDED,
      status: UserStatus.ACTIVE,
      changed: true,
      revokedSessions: 0,
    });
  });

  it('requires USER_REACTIVATE permission', async () => {
    await service.reactivate(input);

    expect(actorAuthorization.authorize).toHaveBeenCalledWith(
      transaction,
      actor,
      IDENTITY_PERMISSION.USER_REACTIVATE,
    );
  });

  it('acquires the shared authorization lock first', async () => {
    await service.reactivate(input);

    expect(transaction.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
      roleRepository.lockUsers.mock.invocationCallOrder[0],
    );
  });

  it('locks actor and target accounts', async () => {
    await service.reactivate(input);

    expect(roleRepository.lockUsers).toHaveBeenCalledWith(
      transaction,
      actor.userId,
      targetUserId,
    );
  });

  it('checks eligibility before changing account status', async () => {
    await service.reactivate(input);

    expect(repository.getEligibility.mock.invocationCallOrder[0]).toBeLessThan(
      repository.reactivateAccount.mock.invocationCallOrder[0],
    );
  });

  it('updates only the target account', async () => {
    await service.reactivate(input);

    expect(repository.reactivateAccount).toHaveBeenCalledWith(
      transaction,
      targetUserId,
    );
  });

  it('does not create or restore sessions', async () => {
    await service.reactivate(input);

    expect(transaction.session.updateMany).not.toHaveBeenCalled();

    expect(transaction.session.create).not.toHaveBeenCalled();

    expect(transaction.$executeRaw).toHaveBeenCalledTimes(1);
  });

  it('records the reactivation audit event', async () => {
    const result = await service.reactivate(input);

    expect(audit.recordReactivation).toHaveBeenCalledWith(
      transaction,
      input,
      result,
    );
  });

  it('normalizes the audit reason', async () => {
    await service.reactivate({
      ...input,
      reason: '  Account investigation completed  ',
    });

    expect(audit.recordReactivation).toHaveBeenCalledWith(
      transaction,
      input,
      expect.any(Object),
    );
  });

  it('rejects invalid reasons before transaction', async () => {
    await expect(
      service.reactivate({
        ...input,
        reason: 'short',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects malformed target identifiers', async () => {
    await expect(
      service.reactivate({
        ...input,
        targetUserId: 'invalid',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects self-reactivation', async () => {
    await expect(
      service.reactivate({
        ...input,
        targetUserId: actor.userId,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(repository.reactivateAccount).not.toHaveBeenCalled();
  });

  it('returns 404 for missing target accounts', async () => {
    roleRepository.lockUsers.mockResolvedValue([actorUser]);

    await expect(service.reactivate(input)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it.each([RoleCode.ADMIN, RoleCode.SUPER_ADMIN])(
    'prevents ADMIN from reactivating %s',
    async (role) => {
      roleRepository.resolveAuthorization.mockResolvedValue({
        roles: [role],
        permissions: [],
      });

      await expect(service.reactivate(input)).rejects.toBeInstanceOf(
        ForbiddenException,
      );

      expect(repository.reactivateAccount).not.toHaveBeenCalled();
    },
  );

  it.each([RoleCode.ADMIN, RoleCode.SUPER_ADMIN])(
    'allows SUPER_ADMIN to reactivate %s',
    async (role) => {
      actorAuthorization.authorize.mockResolvedValue([RoleCode.SUPER_ADMIN]);

      roleRepository.resolveAuthorization.mockResolvedValue({
        roles: [role],
        permissions: [],
      });

      await expect(service.reactivate(input)).resolves.toMatchObject({
        changed: true,
        status: UserStatus.ACTIVE,
      });
    },
  );

  it('rejects unverified accounts', async () => {
    repository.getEligibility.mockResolvedValue({
      emailVerifiedAt: null,
      hasCredential: true,
    });

    await expect(service.reactivate(input)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(repository.reactivateAccount).not.toHaveBeenCalled();
  });

  it('rejects accounts without credentials', async () => {
    repository.getEligibility.mockResolvedValue({
      emailVerifiedAt: new Date(),
      hasCredential: false,
    });

    await expect(service.reactivate(input)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(repository.reactivateAccount).not.toHaveBeenCalled();
  });

  it('rejects missing eligibility records', async () => {
    repository.getEligibility.mockResolvedValue(null);

    await expect(service.reactivate(input)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it.each([UserStatus.DEACTIVATED, UserStatus.PENDING_VERIFICATION])(
    'rejects invalid transition from %s',
    async (status) => {
      roleRepository.lockUsers.mockResolvedValue([
        actorUser,
        {
          ...targetUser,
          status,
        },
      ]);

      await expect(service.reactivate(input)).rejects.toBeInstanceOf(
        ConflictException,
      );

      expect(repository.reactivateAccount).not.toHaveBeenCalled();
    },
  );

  it('handles repeated reactivation without mutation', async () => {
    roleRepository.lockUsers.mockResolvedValue([
      actorUser,
      {
        ...targetUser,
        status: UserStatus.ACTIVE,
      },
    ]);

    await expect(service.reactivate(input)).resolves.toMatchObject({
      changed: false,
      previousStatus: UserStatus.ACTIVE,
      status: UserStatus.ACTIVE,
      revokedSessions: 0,
    });

    expect(repository.getEligibility).not.toHaveBeenCalled();

    expect(repository.reactivateAccount).not.toHaveBeenCalled();

    expect(audit.recordReactivation).toHaveBeenCalledTimes(1);
  });

  it('rejects failed conditional updates', async () => {
    repository.reactivateAccount.mockResolvedValue(false);

    await expect(service.reactivate(input)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(audit.recordReactivation).not.toHaveBeenCalled();
  });

  it.each([new UnauthorizedException(), new ForbiddenException()])(
    'preserves authorization errors',
    async (error) => {
      actorAuthorization.authorize.mockRejectedValue(error);

      await expect(service.reactivate(input)).rejects.toBe(error);

      expect(repository.reactivateAccount).not.toHaveBeenCalled();
    },
  );

  it('sanitizes database failures', async () => {
    repository.reactivateAccount.mockRejectedValue(
      new Error('Sensitive database information'),
    );

    await expect(service.reactivate(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('fails the transaction when auditing fails', async () => {
    audit.recordReactivation.mockRejectedValue(
      new Error('Audit database unavailable'),
    );

    await expect(service.reactivate(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('uses bounded transaction settings', async () => {
    await service.reactivate(input);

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

    await expect(service.reactivate(input)).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    expect(repository.reactivateAccount).not.toHaveBeenCalled();

    expect(audit.recordReactivation).not.toHaveBeenCalled();
  });

  describe('Guardian-managed child protection', () => {
    it('rejects a child target before administrative reactivate', async () => {
      findChildProfile.mockResolvedValue({
        userId: targetUserId,
      });

      await expect(
        service.reactivate(input),
      ).rejects.toThrow(
        'Child accounts require a dedicated administration workflow',
      );

      expect(repository.reactivateAccount).not.toHaveBeenCalled();
    });

    it('fails closed when child protection lookup fails', async () => {
      findChildProfile.mockRejectedValue(
        new Error('Child profile lookup failed'),
      );

      await expect(
        service.reactivate(input),
      ).rejects.toThrow();

      expect(repository.reactivateAccount).not.toHaveBeenCalled();
    });
  });
});
