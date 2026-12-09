import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RoleCode, UserStatus } from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

import type { UserAdministrationRepository } from '../repositories/user-administration.repository.js';

import type { AdminUserActivityRepository } from '../repositories/admin-user-activity.repository.js';

import type { AdminActorAuthorizationService } from './admin-actor-authorization.service.js';

import { AdminUserDetailsService } from './admin-user-details.service.js';

describe('AdminUserDetailsService', () => {
  const now = new Date('2026-01-01T00:00:00.000Z');

  const input = {
    actor: {
      userId: '11111111-1111-4111-8111-111111111111',
      sessionId: '22222222-2222-4222-8222-222222222222',
    },
    targetUserId: '33333333-3333-4333-8333-333333333333',
  };

  const user = {
    id: input.targetUserId,
    email: 'learner@example.test',
    displayName: 'Test Learner',
    status: UserStatus.ACTIVE,
    emailVerifiedAt: now,
    createdAt: now,
    updatedAt: now,
    roles: [
      {
        code: RoleCode.STUDENT,
        name: 'Student',
      },
    ],
    hasCredential: true,
  };

  const sessions = {
    total: 3,
    active: 1,
    revoked: 1,
    expired: 1,
  };

  const devices = {
    total: 2,
    active: 1,
    revoked: 1,
  };

  const transaction = {
    $executeRaw: vi.fn(),
    $queryRaw: vi.fn(),
  };

  const prisma = {
    $transaction: vi.fn(),
  };

  const repository = {
    findById: vi.fn(),
  };

  const actorAuthorization = {
    authorizeEffective: vi.fn(),
  };

  const activityRepository = {
    getSessionSummary: vi.fn(),
    getDeviceSummary: vi.fn(),
  };

  const service = new AdminUserDetailsService(
    prisma as unknown as PrismaService,
    repository as unknown as UserAdministrationRepository,
    actorAuthorization as unknown as AdminActorAuthorizationService,
    activityRepository as unknown as AdminUserActivityRepository,
  );

  beforeEach(() => {
    vi.resetAllMocks();

    prisma.$transaction.mockImplementation(async (callback) =>
      callback(transaction),
    );

    transaction.$executeRaw.mockResolvedValue(0);

    transaction.$queryRaw.mockResolvedValue([{ now }]);

    repository.findById.mockResolvedValue(user);

    actorAuthorization.authorizeEffective.mockResolvedValue({
      roles: [RoleCode.ADMIN],
      permissions: [
        IDENTITY_PERMISSION.USER_READ,
        IDENTITY_PERMISSION.SESSION_READ,
      ],
    });

    activityRepository.getSessionSummary.mockResolvedValue(sessions);

    activityRepository.getDeviceSummary.mockResolvedValue(devices);
  });

  it('returns user details and activity summaries', async () => {
    await expect(service.getUser(input)).resolves.toEqual({
      ...user,
      sessions,
      devices,
    });
  });

  it('requires explicit USER_READ permission', async () => {
    await service.getUser(input);

    expect(actorAuthorization.authorizeEffective).toHaveBeenCalledWith(
      transaction,
      input.actor,
      IDENTITY_PERMISSION.USER_READ,
    );
  });

  it('acquires the shared authorization lock first', async () => {
    await service.getUser(input);

    expect(transaction.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
      actorAuthorization.authorizeEffective.mock.invocationCallOrder[0],
    );
  });

  it('passes trusted actor roles to the repository', async () => {
    await service.getUser(input);

    expect(repository.findById).toHaveBeenCalledWith(
      transaction,
      input.targetUserId,
      [RoleCode.ADMIN],
      [IDENTITY_PERMISSION.USER_READ, IDENTITY_PERMISSION.SESSION_READ],
    );
  });

  it('supports SUPER_ADMIN visibility', async () => {
    actorAuthorization.authorizeEffective.mockResolvedValue({
      roles: [RoleCode.SUPER_ADMIN],
      permissions: [
        IDENTITY_PERMISSION.USER_READ,
        IDENTITY_PERMISSION.SESSION_READ,
      ],
    });

    await service.getUser(input);

    expect(repository.findById).toHaveBeenCalledWith(
      transaction,
      input.targetUserId,
      [RoleCode.SUPER_ADMIN],
      [IDENTITY_PERMISSION.USER_READ, IDENTITY_PERMISSION.SESSION_READ],
    );
  });

  it('returns 404 for missing or invisible users', async () => {
    repository.findById.mockResolvedValue(null);

    await expect(service.getUser(input)).rejects.toBeInstanceOf(
      NotFoundException,
    );

    expect(activityRepository.getSessionSummary).not.toHaveBeenCalled();

    expect(activityRepository.getDeviceSummary).not.toHaveBeenCalled();
  });

  it('rejects malformed target identifiers', async () => {
    await expect(
      service.getUser({
        ...input,
        targetUserId: 'invalid',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('normalizes target identifiers', async () => {
    const targetUserId = 'AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA';

    await service.getUser({
      ...input,
      targetUserId,
    });

    expect(repository.findById).toHaveBeenCalledWith(
      transaction,
      targetUserId.toLowerCase(),
      [RoleCode.ADMIN],
      [IDENTITY_PERMISSION.USER_READ, IDENTITY_PERMISSION.SESSION_READ],
    );
  });

  it.each([new UnauthorizedException(), new ForbiddenException()])(
    'preserves actor authorization errors',
    async (error) => {
      actorAuthorization.authorizeEffective.mockRejectedValue(error);

      await expect(service.getUser(input)).rejects.toBe(error);

      expect(repository.findById).not.toHaveBeenCalled();
    },
  );

  it('uses the database clock for session expiry', async () => {
    await service.getUser(input);

    expect(activityRepository.getSessionSummary).toHaveBeenCalledWith(
      transaction,
      input.targetUserId,
      now,
    );
  });

  it('rejects missing database clock results', async () => {
    transaction.$queryRaw.mockResolvedValue([]);

    await expect(service.getUser(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('rejects invalid database clock results', async () => {
    transaction.$queryRaw.mockResolvedValue([{ now: 'invalid' }]);

    await expect(service.getUser(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('queries only the target account activity', async () => {
    await service.getUser(input);

    expect(activityRepository.getDeviceSummary).toHaveBeenCalledWith(
      transaction,
      input.targetUserId,
    );
  });

  it('sanitizes database transaction failures', async () => {
    prisma.$transaction.mockRejectedValue(
      new Error('Sensitive database information'),
    );

    await expect(service.getUser(input)).rejects.toThrow(
      'User administration temporarily unavailable',
    );
  });

  it('sanitizes session query failures', async () => {
    activityRepository.getSessionSummary.mockRejectedValue(
      new Error('Sensitive database information'),
    );

    await expect(service.getUser(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('sanitizes device query failures', async () => {
    activityRepository.getDeviceSummary.mockRejectedValue(
      new Error('Sensitive database information'),
    );

    await expect(service.getUser(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('uses bounded transaction settings', async () => {
    await service.getUser(input);

    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'ReadCommitted',
      maxWait: 5000,
      timeout: 10000,
    });
  });

  describe('independent activity permissions', () => {
    it('returns account details without session permission', async () => {
      actorAuthorization.authorizeEffective.mockResolvedValue({
        roles: [RoleCode.ADMIN],
        permissions: [IDENTITY_PERMISSION.USER_READ],
      });

      await expect(service.getUser(input)).resolves.toEqual({
        ...user,
        sessions: null,
        devices: null,
      });
    });

    it('does not query restricted session information', async () => {
      actorAuthorization.authorizeEffective.mockResolvedValue({
        roles: [RoleCode.ADMIN],
        permissions: [IDENTITY_PERMISSION.USER_READ],
      });

      await service.getUser(input);

      expect(activityRepository.getSessionSummary).not.toHaveBeenCalled();

      expect(activityRepository.getDeviceSummary).not.toHaveBeenCalled();

      expect(transaction.$queryRaw).not.toHaveBeenCalled();
    });

    it('returns activity when both permissions are granted', async () => {
      actorAuthorization.authorizeEffective.mockResolvedValue({
        roles: [RoleCode.ADMIN],
        permissions: [
          IDENTITY_PERMISSION.USER_READ,
          IDENTITY_PERMISSION.SESSION_READ,
        ],
      });

      await expect(service.getUser(input)).resolves.toEqual({
        ...user,
        sessions,
        devices,
      });
    });

    it('does not infer session read from session revoke', async () => {
      actorAuthorization.authorizeEffective.mockResolvedValue({
        roles: [RoleCode.ADMIN],
        permissions: [
          IDENTITY_PERMISSION.USER_READ,
          IDENTITY_PERMISSION.SESSION_REVOKE,
        ],
      });

      await expect(service.getUser(input)).resolves.toEqual({
        ...user,
        sessions: null,
        devices: null,
      });

      expect(activityRepository.getSessionSummary).not.toHaveBeenCalled();

      expect(activityRepository.getDeviceSummary).not.toHaveBeenCalled();
    });

    it('does not bypass explicit session permission by role name', async () => {
      actorAuthorization.authorizeEffective.mockResolvedValue({
        roles: [RoleCode.SUPER_ADMIN],
        permissions: [IDENTITY_PERMISSION.USER_READ],
      });

      await expect(service.getUser(input)).resolves.toEqual({
        ...user,
        sessions: null,
        devices: null,
      });
    });

    it('does not substitute session read for user read', async () => {
      actorAuthorization.authorizeEffective.mockRejectedValue(
        new ForbiddenException(),
      );

      await expect(service.getUser(input)).rejects.toBeInstanceOf(
        ForbiddenException,
      );

      expect(actorAuthorization.authorizeEffective).toHaveBeenCalledWith(
        transaction,
        input.actor,
        IDENTITY_PERMISSION.USER_READ,
      );

      expect(repository.findById).not.toHaveBeenCalled();

      expect(activityRepository.getSessionSummary).not.toHaveBeenCalled();
    });
  });
});
