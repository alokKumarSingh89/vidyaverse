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

import type { RoleManagementRepository } from '../../authorization/repositories/role-management.repository.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

import type { AdminSessionManagementRepository } from '../repositories/admin-session-management.repository.js';

import type { AdminActorAuthorizationService } from './admin-actor-authorization.service.js';

import type { AccountLifecycleAuditService } from './account-lifecycle-audit.service.js';

import { AdminSessionManagementService } from './admin-session-management.service.js';

describe('AdminSessionManagementService', () => {
  const actor = {
    userId: '11111111-1111-4111-8111-111111111111',
    sessionId: '22222222-2222-4222-8222-222222222222',
  };

  const targetUserId = '33333333-3333-4333-8333-333333333333';

  const sessionId = '44444444-4444-4444-8444-444444444444';

  const listInput = {
    actor,
    targetUserId,
    limit: 20,
    offset: 0,
  };

  const revokeInput = {
    actor,
    targetUserId,
    sessionId,
    reason: 'Account security investigation',
  };

  const transaction = {
    $executeRaw: vi.fn(),
    childProfile: {
      findUnique: vi.fn(),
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
    listSessions: vi.fn(),
    sessionExists: vi.fn(),
    revokeSession: vi.fn(),
    revokeAllSessions: vi.fn(),
  };

  const actorAuthorization = {
    authorizeEffective: vi.fn(),
  };

  const audit = {
    recordSessionRevocation: vi.fn(),
  };

  const service = new AdminSessionManagementService(
    prisma as unknown as PrismaService,
    roleRepository as unknown as RoleManagementRepository,
    repository as unknown as AdminSessionManagementRepository,
    actorAuthorization as unknown as AdminActorAuthorizationService,
    audit as unknown as AccountLifecycleAuditService,
  );

  const listResult = {
    items: [],
    pagination: {
      limit: 20,
      offset: 0,
      total: 0,
      hasMore: false,
    },
  };

  beforeEach(() => {
    vi.resetAllMocks();

    prisma.$transaction.mockImplementation(async (callback) =>
      callback(transaction),
    );

    transaction.$executeRaw.mockResolvedValue(0);

    transaction.childProfile.findUnique.mockResolvedValue(null);

    roleRepository.lockUsers.mockResolvedValue([
      {
        id: actor.userId,
        status: UserStatus.ACTIVE,
      },
      {
        id: targetUserId,
        status: UserStatus.ACTIVE,
      },
    ]);

    roleRepository.resolveAuthorization.mockResolvedValue({
      roles: [RoleCode.STUDENT],
      permissions: [],
    });

    actorAuthorization.authorizeEffective.mockResolvedValue({
      roles: [RoleCode.ADMIN],
      permissions: [
        IDENTITY_PERMISSION.SESSION_READ,
        IDENTITY_PERMISSION.SESSION_REVOKE,
        IDENTITY_PERMISSION.LEARNING_ACCESS,
      ],
    });

    repository.listSessions.mockResolvedValue(listResult);
    repository.sessionExists.mockResolvedValue(true);
    repository.revokeSession.mockResolvedValue(1);
    repository.revokeAllSessions.mockResolvedValue(5);

    audit.recordSessionRevocation.mockResolvedValue(undefined);
  });

  it('lists target sessions', async () => {
    await expect(service.listSessions(listInput)).resolves.toEqual(listResult);

    expect(repository.listSessions).toHaveBeenCalledWith(
      transaction,
      targetUserId,
      20,
      0,
    );
  });

  describe('child-account session privacy', () => {
    it.each([
      [RoleCode.ADMIN],
      [RoleCode.SUPER_ADMIN],
      [RoleCode.ADMIN, RoleCode.PARENT],
      [RoleCode.SUPER_ADMIN, RoleCode.PARENT],
    ])('protects child sessions from roles %j', (...roles) => {
      actorAuthorization.authorizeEffective.mockResolvedValue({
        roles,
        permissions: [IDENTITY_PERMISSION.SESSION_READ],
      });

      transaction.childProfile.findUnique.mockResolvedValue({
        userId: targetUserId,
      });

      return expect(service.listSessions(listInput))
        .rejects.toBeInstanceOf(NotFoundException)
        .then(() => {
          expect(repository.listSessions).not.toHaveBeenCalled();

          expect(roleRepository.resolveAuthorization).not.toHaveBeenCalled();
        });
    });

    it('authorizes the actor before checking child classification', async () => {
      actorAuthorization.authorizeEffective.mockRejectedValue(
        new ForbiddenException(),
      );

      await expect(service.listSessions(listInput)).rejects.toBeInstanceOf(
        ForbiddenException,
      );

      expect(transaction.childProfile.findUnique).not.toHaveBeenCalled();

      expect(repository.listSessions).not.toHaveBeenCalled();
    });

    it('fails closed when child classification cannot be loaded', async () => {
      transaction.childProfile.findUnique.mockRejectedValue(
        new Error('Database unavailable'),
      );

      await expect(service.listSessions(listInput)).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );

      expect(repository.listSessions).not.toHaveBeenCalled();
    });

    it('preserves emergency session revocation', async () => {
      transaction.childProfile.findUnique.mockResolvedValue({
        userId: targetUserId,
      });

      await expect(service.revoke(revokeInput)).resolves.toMatchObject({
        success: true,
        revokedSessions: 1,
      });

      expect(repository.revokeSession).toHaveBeenCalled();

      expect(transaction.childProfile.findUnique).not.toHaveBeenCalled();
    });
  });

  it('requires SESSION_READ permission', async () => {
    await service.listSessions(listInput);

    expect(actorAuthorization.authorizeEffective).toHaveBeenCalledWith(
      transaction,
      actor,
      IDENTITY_PERMISSION.SESSION_READ,
    );
  });

  it.each([
    { limit: 0, offset: 0 },
    { limit: 101, offset: 0 },
    { limit: 1.5, offset: 0 },
    { limit: 20, offset: -1 },
    { limit: 20, offset: 10001 },
  ])('rejects invalid pagination %j', async (pagination) => {
    await expect(
      service.listSessions({
        ...listInput,
        ...pagination,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('revokes an individual session', async () => {
    await expect(service.revoke(revokeInput)).resolves.toEqual({
      success: true,
      userId: targetUserId,
      sessionId,
      previousStatus: UserStatus.ACTIVE,
      status: UserStatus.ACTIVE,
      changed: true,
      revokedSessions: 1,
    });

    expect(repository.revokeSession).toHaveBeenCalledWith(
      transaction,
      targetUserId,
      sessionId,
    );

    expect(repository.revokeAllSessions).not.toHaveBeenCalled();
  });

  it('requires SESSION_REVOKE permission', async () => {
    await service.revoke(revokeInput);

    expect(actorAuthorization.authorizeEffective).toHaveBeenCalledWith(
      transaction,
      actor,
      IDENTITY_PERMISSION.SESSION_REVOKE,
    );
  });

  it('revokes all sessions when no session identifier is provided', async () => {
    const { sessionId: _, ...input } = revokeInput;

    await expect(service.revoke(input)).resolves.toMatchObject({
      sessionId: null,
      changed: true,
      revokedSessions: 5,
    });

    expect(repository.revokeAllSessions).toHaveBeenCalledWith(
      transaction,
      targetUserId,
    );

    expect(repository.revokeSession).not.toHaveBeenCalled();
  });

  it('does not interpret an invalid session identifier as revoke-all', async () => {
    await expect(
      service.revoke({
        ...revokeInput,
        sessionId: '',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(repository.revokeAllSessions).not.toHaveBeenCalled();
  });

  it('rejects sessions owned by another user', async () => {
    repository.sessionExists.mockResolvedValue(false);

    await expect(service.revoke(revokeInput)).rejects.toBeInstanceOf(
      NotFoundException,
    );

    expect(repository.revokeSession).not.toHaveBeenCalled();
  });

  it('records idempotent revocation', async () => {
    repository.revokeSession.mockResolvedValue(0);

    const result = await service.revoke(revokeInput);

    expect(result).toMatchObject({
      changed: false,
      revokedSessions: 0,
    });

    expect(audit.recordSessionRevocation).toHaveBeenCalledWith(
      transaction,
      revokeInput,
      result,
    );
  });

  it('rejects self-revocation through administrative APIs', async () => {
    await expect(
      service.revoke({
        ...revokeInput,
        targetUserId: actor.userId,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it.each([RoleCode.ADMIN, RoleCode.SUPER_ADMIN])(
    'prevents ADMIN from managing %s sessions',
    async (role) => {
      roleRepository.resolveAuthorization.mockResolvedValue({
        roles: [role],
        permissions: [],
      });

      await expect(service.revoke(revokeInput)).rejects.toBeInstanceOf(
        ForbiddenException,
      );

      expect(repository.revokeSession).not.toHaveBeenCalled();
    },
  );

  it('allows SUPER_ADMIN to revoke ADMIN sessions', async () => {
    actorAuthorization.authorizeEffective.mockResolvedValue({
      roles: [RoleCode.SUPER_ADMIN],
      permissions: [
        IDENTITY_PERMISSION.SESSION_READ,
        IDENTITY_PERMISSION.SESSION_REVOKE,
      ],
    });

    roleRepository.resolveAuthorization.mockResolvedValue({
      roles: [RoleCode.ADMIN],
      permissions: [],
    });

    await expect(service.revoke(revokeInput)).resolves.toMatchObject({
      changed: true,
    });
  });

  it('prevents ADMIN from listing privileged sessions', async () => {
    roleRepository.resolveAuthorization.mockResolvedValue({
      roles: [RoleCode.SUPER_ADMIN],
      permissions: [],
    });

    await expect(service.listSessions(listInput)).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    expect(repository.listSessions).not.toHaveBeenCalled();
  });

  it('returns 404 for missing target accounts', async () => {
    roleRepository.lockUsers.mockResolvedValue([{ id: actor.userId }]);

    await expect(service.revoke(revokeInput)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects invalid reasons before opening a transaction', async () => {
    await expect(
      service.revoke({
        ...revokeInput,
        reason: 'short',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('acquires the shared authorization lock first', async () => {
    await service.revoke(revokeInput);

    expect(transaction.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
      roleRepository.lockUsers.mock.invocationCallOrder[0],
    );
  });

  it.each([new UnauthorizedException(), new ForbiddenException()])(
    'preserves actor authorization failures',
    async (error) => {
      actorAuthorization.authorizeEffective.mockRejectedValue(error);

      await expect(service.revoke(revokeInput)).rejects.toBe(error);

      expect(repository.revokeSession).not.toHaveBeenCalled();
    },
  );

  it('sanitizes database failures', async () => {
    repository.revokeSession.mockRejectedValue(
      new Error('Sensitive database information'),
    );

    await expect(service.revoke(revokeInput)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('fails the transaction when audit persistence fails', async () => {
    audit.recordSessionRevocation.mockRejectedValue(
      new Error('Audit unavailable'),
    );

    await expect(service.revoke(revokeInput)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('preserves the account status', async () => {
    roleRepository.lockUsers.mockResolvedValue([
      {
        id: actor.userId,
        status: UserStatus.ACTIVE,
      },
      {
        id: targetUserId,
        status: UserStatus.SUSPENDED,
      },
    ]);

    await expect(service.revoke(revokeInput)).resolves.toMatchObject({
      previousStatus: UserStatus.SUSPENDED,
      status: UserStatus.SUSPENDED,
    });
  });

  describe('effective permission boundaries', () => {
    function mockProtectedTarget() {
      roleRepository.resolveAuthorization.mockResolvedValue({
        roles: [RoleCode.CONTENT_MANAGER],
        permissions: [IDENTITY_PERMISSION.CURRICULUM_PUBLISH],
      });
    }

    it('rejects listing sessions outside actor authority', async () => {
      mockProtectedTarget();

      await expect(service.listSessions(listInput)).rejects.toBeInstanceOf(
        ForbiddenException,
      );

      expect(repository.listSessions).not.toHaveBeenCalled();

      expect(audit.recordSessionRevocation).not.toHaveBeenCalled();
    });

    it('rejects individual revocation outside actor authority', async () => {
      mockProtectedTarget();

      await expect(service.revoke(revokeInput)).rejects.toBeInstanceOf(
        ForbiddenException,
      );

      expect(repository.sessionExists).not.toHaveBeenCalled();

      expect(repository.revokeSession).not.toHaveBeenCalled();

      expect(repository.revokeAllSessions).not.toHaveBeenCalled();

      expect(audit.recordSessionRevocation).not.toHaveBeenCalled();
    });

    it('rejects bulk revocation outside actor authority', async () => {
      mockProtectedTarget();

      const { sessionId: _, ...input } = revokeInput;

      await expect(service.revoke(input)).rejects.toBeInstanceOf(
        ForbiddenException,
      );

      expect(repository.revokeSession).not.toHaveBeenCalled();

      expect(repository.revokeAllSessions).not.toHaveBeenCalled();

      expect(audit.recordSessionRevocation).not.toHaveBeenCalled();
    });

    it('allows listing sessions within actor authority', async () => {
      roleRepository.resolveAuthorization.mockResolvedValue({
        roles: [RoleCode.STUDENT],
        permissions: [IDENTITY_PERMISSION.LEARNING_ACCESS],
      });

      await expect(service.listSessions(listInput)).resolves.toEqual(
        listResult,
      );
    });

    it('allows individual revocation within actor authority', async () => {
      roleRepository.resolveAuthorization.mockResolvedValue({
        roles: [RoleCode.STUDENT],
        permissions: [IDENTITY_PERMISSION.LEARNING_ACCESS],
      });

      await expect(service.revoke(revokeInput)).resolves.toMatchObject({
        changed: true,
        revokedSessions: 1,
      });
    });

    it('rejects targets with mixed allowed and disallowed permissions', async () => {
      roleRepository.resolveAuthorization.mockResolvedValue({
        roles: [RoleCode.STUDENT, RoleCode.CONTENT_MANAGER],
        permissions: [
          IDENTITY_PERMISSION.LEARNING_ACCESS,
          IDENTITY_PERMISSION.CURRICULUM_PUBLISH,
        ],
      });

      await expect(service.listSessions(listInput)).rejects.toBeInstanceOf(
        ForbiddenException,
      );

      expect(repository.listSessions).not.toHaveBeenCalled();
    });

    it('preserves SUPER_ADMIN target management authority', async () => {
      mockProtectedTarget();

      actorAuthorization.authorizeEffective.mockResolvedValue({
        roles: [RoleCode.SUPER_ADMIN],
        permissions: [
          IDENTITY_PERMISSION.SESSION_READ,
          IDENTITY_PERMISSION.SESSION_REVOKE,
        ],
      });

      await expect(service.listSessions(listInput)).resolves.toEqual(
        listResult,
      );

      await expect(service.revoke(revokeInput)).resolves.toMatchObject({
        changed: true,
        revokedSessions: 1,
      });
    });
  });
});
