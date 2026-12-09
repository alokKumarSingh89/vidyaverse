import {
  BadRequestException,
  ForbiddenException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { UserStatus } from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import type { RoleManagementRepository } from '../../authorization/repositories/role-management.repository.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import { SelfProfileUpdateService } from './self-profile-update.service.js';

describe('SelfProfileUpdateService', () => {
  const principal: AuthenticatedPrincipal = {
    userId: '00000000-0000-4000-8000-000000000001',
    sessionId: '00000000-0000-4000-8000-000000000002',
    tokenId: 'token-id',
    issuedAt: 100,
    expiresAt: 200,
  };

  const transaction = {
    $executeRaw: vi.fn(),
    user: {
      findFirst: vi.fn(),
      updateMany: vi.fn(),
    },
  };

  const prisma = {
    $transaction: vi.fn(),
  };

  const roles = {
    lockUsers: vi.fn(),
    hasActiveSession: vi.fn(),
    resolveAuthorization: vi.fn(),
  };

  const service = new SelfProfileUpdateService(
    prisma as unknown as PrismaService,
    roles as unknown as RoleManagementRepository,
  );

  const input = {
    displayName: 'Updated Name',
  };

  beforeEach(() => {
    vi.resetAllMocks();

    prisma.$transaction.mockImplementation(
      async (callback: (tx: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    );

    transaction.$executeRaw.mockResolvedValue(1);

    transaction.user.findFirst.mockResolvedValue({
      id: principal.userId,
      displayName: 'Original Name',
    });

    transaction.user.updateMany.mockResolvedValue({
      count: 1,
    });

    roles.lockUsers.mockResolvedValue([]);

    roles.hasActiveSession.mockResolvedValue(true);

    roles.resolveAuthorization.mockResolvedValue({
      roles: [],
      permissions: [IDENTITY_PERMISSION.PROFILE_UPDATE_SELF],
    });
  });

  it('updates the authenticated user profile', async () => {
    await expect(service.update(principal, input)).resolves.toEqual({
      userId: principal.userId,
      displayName: input.displayName,
      changed: true,
    });
  });

  it('locks only the authenticated user', async () => {
    await service.update(principal, input);

    expect(roles.lockUsers).toHaveBeenCalledWith(
      transaction,
      principal.userId,
      principal.userId,
    );
  });

  it('requires an active non-deleted account', async () => {
    await service.update(principal, input);

    expect(transaction.user.findFirst).toHaveBeenCalledWith({
      where: {
        id: principal.userId,
        status: UserStatus.ACTIVE,
        deletedAt: null,
        emailVerifiedAt: {
          not: null,
        },
      },
      select: {
        id: true,
        displayName: true,
      },
    });
  });

  it('updates only the display name', async () => {
    await service.update(principal, input);

    expect(transaction.user.updateMany).toHaveBeenCalledWith({
      where: {
        id: principal.userId,
        status: UserStatus.ACTIVE,
        deletedAt: null,
      },
      data: {
        displayName: input.displayName,
      },
    });
  });

  it('ignores unapproved fields at the service boundary', async () => {
    const maliciousInput = {
      displayName: 'Updated Name',
      userId: 'another-user',
      email: 'another@example.test',
      status: UserStatus.SUSPENDED,
      roles: ['SUPER_ADMIN'],
    };

    await service.update(principal, maliciousInput);

    expect(transaction.user.updateMany).toHaveBeenCalledWith({
      where: {
        id: principal.userId,
        status: UserStatus.ACTIVE,
        deletedAt: null,
      },
      data: {
        displayName: 'Updated Name',
      },
    });
  });

  it('requires a current active session', async () => {
    roles.hasActiveSession.mockResolvedValue(false);

    await expect(service.update(principal, input)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    expect(transaction.user.updateMany).not.toHaveBeenCalled();
  });

  it('rejects inactive or deleted accounts', async () => {
    transaction.user.findFirst.mockResolvedValue(null);

    await expect(service.update(principal, input)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('requires the independent self-update permission', async () => {
    roles.resolveAuthorization.mockResolvedValue({
      roles: [],
      permissions: [IDENTITY_PERMISSION.PROFILE_READ_SELF],
    });

    await expect(service.update(principal, input)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('does not allow admin update permission to replace self-update', async () => {
    roles.resolveAuthorization.mockResolvedValue({
      roles: [],
      permissions: [IDENTITY_PERMISSION.USER_UPDATE],
    });

    await expect(service.update(principal, input)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('supports idempotent profile updates', async () => {
    transaction.user.findFirst.mockResolvedValue({
      id: principal.userId,
      displayName: input.displayName,
    });

    await expect(service.update(principal, input)).resolves.toMatchObject({
      changed: false,
    });

    expect(transaction.user.updateMany).not.toHaveBeenCalled();
  });

  it('trims surrounding whitespace', async () => {
    await expect(
      service.update(principal, {
        displayName: '  Updated Name  ',
      }),
    ).resolves.toMatchObject({
      displayName: 'Updated Name',
    });
  });

  it('supports Hindi names', async () => {
    await expect(
      service.update(principal, {
        displayName: 'आलोक सिंह',
      }),
    ).resolves.toMatchObject({
      displayName: 'आलोक सिंह',
    });
  });

  it('normalizes Unicode names', async () => {
    await expect(
      service.update(principal, {
        displayName: 'Jose\u0301',
      }),
    ).resolves.toMatchObject({
      displayName: 'José',
    });
  });

  it.each([
    '',
    ' ',
    'A',
    'a'.repeat(151),
    'Invalid\nName',
    'Invalid\u0000Name',
    'Invalid\uD800Name',
  ])('rejects invalid display names: %j', async (name) => {
    await expect(
      service.update(principal, {
        displayName: name,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects an unsuccessful conditional update', async () => {
    transaction.user.updateMany.mockResolvedValue({
      count: 0,
    });

    await expect(service.update(principal, input)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('returns a safe error when persistence fails', async () => {
    transaction.user.updateMany.mockRejectedValue(
      new Error('Database unavailable'),
    );

    await expect(service.update(principal, input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
