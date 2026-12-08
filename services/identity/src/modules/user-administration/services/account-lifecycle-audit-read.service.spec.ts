import {
  BadRequestException,
  ForbiddenException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  RoleCode,
  AccountLifecycleAction,
} from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import type { RoleManagementRepository } from '../../authorization/repositories/role-management.repository.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

import type { AccountLifecycleAuditReadRepository } from '../repositories/account-lifecycle-audit-read.repository.js';

import type { AdminActorAuthorizationService } from './admin-actor-authorization.service.js';

import { AccountLifecycleAuditReadService } from './account-lifecycle-audit-read.service.js';

describe('AccountLifecycleAuditReadService', () => {
  const actor = {
    userId: '11111111-1111-4111-8111-111111111111',
    sessionId: '22222222-2222-4222-8222-222222222222',
  };

  const targetUserId = '33333333-3333-4333-8333-333333333333';

  const targetSessionId = '44444444-4444-4444-8444-444444444444';

  const query = {
    limit: 20,
    offset: 0,
  };

  const result = {
    items: [],
    pagination: {
      limit: 20,
      offset: 0,
      total: 0,
      hasMore: false,
    },
  };

  const transaction = {
    $executeRaw: vi.fn(),
  };

  const prisma = {
    $transaction: vi.fn(),
  };

  const roleRepository = {
    lockUsers: vi.fn(),
  };

  const repository = {
    list: vi.fn(),
  };

  const actorAuthorization = {
    authorize: vi.fn(),
  };

  const service = new AccountLifecycleAuditReadService(
    prisma as unknown as PrismaService,
    roleRepository as unknown as RoleManagementRepository,
    repository as unknown as AccountLifecycleAuditReadRepository,
    actorAuthorization as unknown as AdminActorAuthorizationService,
  );

  beforeEach(() => {
    vi.resetAllMocks();

    prisma.$transaction.mockImplementation(async (callback) =>
      callback(transaction),
    );

    transaction.$executeRaw.mockResolvedValue(0);

    roleRepository.lockUsers.mockResolvedValue([]);

    actorAuthorization.authorize.mockResolvedValue([RoleCode.SUPER_ADMIN]);

    repository.list.mockResolvedValue(result);
  });

  it('returns audit events for SUPER_ADMIN', async () => {
    await expect(service.list(actor, query)).resolves.toEqual(result);
  });

  it('requires AUDIT_READ permission', async () => {
    await service.list(actor, query);

    expect(actorAuthorization.authorize).toHaveBeenCalledWith(
      transaction,
      actor,
      IDENTITY_PERMISSION.AUDIT_READ,
    );
  });

  it('acquires the shared authorization lock', async () => {
    await service.list(actor, query);

    expect(transaction.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
      roleRepository.lockUsers.mock.invocationCallOrder[0],
    );
  });

  it('locks the actor account', async () => {
    await service.list(actor, query);

    expect(roleRepository.lockUsers).toHaveBeenCalledWith(
      transaction,
      actor.userId,
      actor.userId,
    );
  });

  it.each([RoleCode.ADMIN, RoleCode.STUDENT, RoleCode.PARENT])(
    'rejects role %s',
    async (role) => {
      actorAuthorization.authorize.mockResolvedValue([role]);

      await expect(service.list(actor, query)).rejects.toBeInstanceOf(
        ForbiddenException,
      );

      expect(repository.list).not.toHaveBeenCalled();
    },
  );

  it('filters by action', async () => {
    await service.list(actor, {
      ...query,
      action: AccountLifecycleAction.ACCOUNT_SUSPENDED,
    });

    expect(repository.list).toHaveBeenCalledWith(
      transaction,
      {
        action: AccountLifecycleAction.ACCOUNT_SUSPENDED,
      },
      20,
      0,
    );
  });

  it('filters by actor, target and session', async () => {
    await service.list(actor, {
      ...query,
      actorUserId: actor.userId,
      targetUserId,
      targetSessionId,
    });

    expect(repository.list).toHaveBeenCalledWith(
      transaction,
      {
        actorUserId: actor.userId,
        targetUserId,
        targetSessionId,
      },
      20,
      0,
    );
  });

  it('uses an inclusive start and exclusive end date', async () => {
    await service.list(actor, {
      ...query,
      from: '2026-12-01T00:00:00.000Z',
      to: '2026-12-09T00:00:00.000Z',
    });

    expect(repository.list).toHaveBeenCalledWith(
      transaction,
      {
        createdAt: {
          gte: new Date('2026-12-01T00:00:00.000Z'),
          lt: new Date('2026-12-09T00:00:00.000Z'),
        },
      },
      20,
      0,
    );
  });

  it.each([
    { from: 'invalid' },
    { from: '2026-12-01' },
    { from: '2026-12-01T00:00:00' },
    { to: 'invalid' },
    {
      from: '2026-12-09T00:00:00Z',
      to: '2026-12-01T00:00:00Z',
    },
    {
      from: '2026-12-01T00:00:00Z',
      to: '2026-12-01T00:00:00Z',
    },
  ])('rejects invalid date range %j', async (dates) => {
    await expect(
      service.list(actor, {
        ...query,
        ...dates,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it.each([
    { limit: 0, offset: 0 },
    { limit: 101, offset: 0 },
    { limit: 1.5, offset: 0 },
    { limit: 20, offset: -1 },
    { limit: 20, offset: 10001 },
  ])('rejects invalid pagination %j', async (pagination) => {
    await expect(service.list(actor, pagination)).rejects.toBeInstanceOf(
      BadRequestException,
    );

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects invalid identifiers', async () => {
    await expect(
      service.list(actor, {
        ...query,
        targetUserId: 'invalid',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it.each([new UnauthorizedException(), new ForbiddenException()])(
    'preserves authorization failures',
    async (error) => {
      actorAuthorization.authorize.mockRejectedValue(error);

      await expect(service.list(actor, query)).rejects.toBe(error);
    },
  );

  it('sanitizes database errors', async () => {
    repository.list.mockRejectedValue(
      new Error('Sensitive database information'),
    );

    await expect(service.list(actor, query)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
