import { ForbiddenException, UnauthorizedException } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { RoleCode, UserStatus } from '../../../generated/prisma/enums.js';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { RoleManagementRepository } from '../../authorization/repositories/role-management.repository.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

import { AdminActorAuthorizationService } from './admin-actor-authorization.service.js';

describe('AdminActorAuthorizationService', () => {
  const actor = {
    userId: '11111111-1111-4111-8111-111111111111',
    sessionId: '22222222-2222-4222-8222-222222222222',
  };

  const user = {
    id: actor.userId,
    status: UserStatus.ACTIVE,
    emailVerifiedAt: new Date(),
  };

  const permission = IDENTITY_PERMISSION.USER_LIST;

  const transaction = {} as Prisma.TransactionClient;

  const repository = {
    lockUsers: vi.fn(),
    hasCredential: vi.fn(),
    hasActiveSession: vi.fn(),
    resolveAuthorization: vi.fn(),
  };

  const service = new AdminActorAuthorizationService(
    repository as unknown as RoleManagementRepository,
  );

  beforeEach(() => {
    vi.resetAllMocks();

    repository.lockUsers.mockResolvedValue([user]);
    repository.hasCredential.mockResolvedValue(true);
    repository.hasActiveSession.mockResolvedValue(true);

    repository.resolveAuthorization.mockResolvedValue({
      roles: [RoleCode.ADMIN],
      permissions: [permission],
    });
  });

  it('authorizes an eligible administrator', async () => {
    await expect(
      service.authorize(transaction, actor, permission),
    ).resolves.toEqual([RoleCode.ADMIN]);
  });

  it('authorizes SUPER_ADMIN', async () => {
    repository.resolveAuthorization.mockResolvedValue({
      roles: [RoleCode.SUPER_ADMIN],
      permissions: [permission],
    });

    await expect(
      service.authorize(transaction, actor, permission),
    ).resolves.toEqual([RoleCode.SUPER_ADMIN]);
  });

  it('locks the authenticated actor', async () => {
    await service.authorize(transaction, actor, permission);

    expect(repository.lockUsers).toHaveBeenCalledWith(
      transaction,
      actor.userId,
      actor.userId,
    );
  });

  it('rejects missing accounts', async () => {
    repository.lockUsers.mockResolvedValue([]);

    await expect(
      service.authorize(transaction, actor, permission),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it.each([
    UserStatus.SUSPENDED,
    UserStatus.DEACTIVATED,
    UserStatus.PENDING_VERIFICATION,
  ])('rejects account status %s', async (status) => {
    repository.lockUsers.mockResolvedValue([{ ...user, status }]);

    await expect(
      service.authorize(transaction, actor, permission),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects unverified accounts', async () => {
    repository.lockUsers.mockResolvedValue([
      { ...user, emailVerifiedAt: null },
    ]);

    await expect(
      service.authorize(transaction, actor, permission),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects accounts without credentials', async () => {
    repository.hasCredential.mockResolvedValue(false);

    await expect(
      service.authorize(transaction, actor, permission),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects revoked or expired sessions', async () => {
    repository.hasActiveSession.mockResolvedValue(false);

    await expect(
      service.authorize(transaction, actor, permission),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(repository.resolveAuthorization).not.toHaveBeenCalled();
  });

  it('rejects missing permissions', async () => {
    repository.resolveAuthorization.mockResolvedValue({
      roles: [RoleCode.ADMIN],
      permissions: [],
    });

    await expect(
      service.authorize(transaction, actor, permission),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects ordinary users even with the permission', async () => {
    repository.resolveAuthorization.mockResolvedValue({
      roles: [RoleCode.STUDENT],
      permissions: [permission],
    });

    await expect(
      service.authorize(transaction, actor, permission),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects accounts without roles', async () => {
    repository.resolveAuthorization.mockResolvedValue({
      roles: [],
      permissions: [permission],
    });

    await expect(
      service.authorize(transaction, actor, permission),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('propagates infrastructure failures', async () => {
    repository.lockUsers.mockRejectedValue(new Error('Database unavailable'));

    await expect(
      service.authorize(transaction, actor, permission),
    ).rejects.toThrow('Database unavailable');
  });
});
