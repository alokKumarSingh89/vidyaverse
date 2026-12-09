import {
  BadRequestException,
  ForbiddenException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RoleCode } from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

import type { UserAdministrationRepository } from '../repositories/user-administration.repository.js';

import type { AdminActorAuthorizationService } from './admin-actor-authorization.service.js';

import { UserAdministrationService } from './user-administration.service.js';

describe('UserAdministrationService', () => {
  const input = {
    actor: {
      userId: '11111111-1111-4111-8111-111111111111',
      sessionId: '22222222-2222-4222-8222-222222222222',
    },

    query: {
      limit: 20,
      offset: 0,
    },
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

  const repository = {
    list: vi.fn(),
  };

  const actorAuthorization = {
    authorizeEffective: vi.fn(),
  };

  const service = new UserAdministrationService(
    prisma as unknown as PrismaService,
    repository as unknown as UserAdministrationRepository,
    actorAuthorization as unknown as AdminActorAuthorizationService,
  );

  beforeEach(() => {
    vi.resetAllMocks();

    prisma.$transaction.mockImplementation(async (callback) =>
      callback(transaction),
    );

    transaction.$executeRaw.mockResolvedValue(0);

    actorAuthorization.authorizeEffective.mockResolvedValue({
      roles: [RoleCode.ADMIN],
      permissions: ['identity.user.read'],
    });

    repository.list.mockResolvedValue(result);
  });

  it('returns the repository result', async () => {
    await expect(service.listUsers(input)).resolves.toEqual(result);
  });

  it('uses the shared transaction lock', async () => {
    await service.listUsers(input);

    expect(transaction.$executeRaw).toHaveBeenCalledTimes(1);

    expect(transaction.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
      actorAuthorization.authorizeEffective.mock.invocationCallOrder[0],
    );
  });

  it('requires explicit USER_LIST permission', async () => {
    await service.listUsers(input);

    expect(actorAuthorization.authorizeEffective).toHaveBeenCalledWith(
      transaction,
      input.actor,
      IDENTITY_PERMISSION.USER_LIST,
    );
  });

  it('passes trusted actor roles to the repository', async () => {
    await service.listUsers(input);

    expect(repository.list).toHaveBeenCalledWith(
      transaction,
      input.query,
      [RoleCode.ADMIN],
      ['identity.user.read'],
    );
  });

  it('uses bounded transaction settings', async () => {
    await service.listUsers(input);

    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'ReadCommitted',
      maxWait: 5000,
      timeout: 10000,
    });
  });

  it.each([new UnauthorizedException(), new ForbiddenException()])(
    'preserves authorization failures',
    async (error) => {
      actorAuthorization.authorizeEffective.mockRejectedValue(error);

      await expect(service.listUsers(input)).rejects.toBe(error);

      expect(repository.list).not.toHaveBeenCalled();
    },
  );

  it('preserves request validation errors', async () => {
    const error = new BadRequestException();

    repository.list.mockRejectedValue(error);

    await expect(service.listUsers(input)).rejects.toBe(error);
  });

  it('sanitizes transaction failures', async () => {
    prisma.$transaction.mockRejectedValue(
      new Error('Sensitive database information'),
    );

    await expect(service.listUsers(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('sanitizes repository failures', async () => {
    repository.list.mockRejectedValue(
      new Error('Sensitive database information'),
    );

    await expect(service.listUsers(input)).rejects.toThrow(
      'User administration temporarily unavailable',
    );
  });

  it('does not authorize when transaction locking fails', async () => {
    transaction.$executeRaw.mockRejectedValue(new Error('Lock failure'));

    await expect(service.listUsers(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );

    expect(actorAuthorization.authorizeEffective).not.toHaveBeenCalled();

    expect(repository.list).not.toHaveBeenCalled();
  });
});
