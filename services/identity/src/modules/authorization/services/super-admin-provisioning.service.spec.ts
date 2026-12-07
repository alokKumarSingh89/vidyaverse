import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../../generated/prisma/client.js';

import { RoleCode, UserStatus } from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import type { SecurityAuditService } from '../../security-audit/services/security-audit.service.js';

import type { RoleManagementRepository } from '../repositories/role-management.repository.js';

import type { RoleSessionInvalidationService } from './role-session-invalidation.service.js';

import { IDENTITY_PERMISSION } from '../constants/permission.constants.js';

import { SuperAdminProvisioningService } from './super-admin-provisioning.service.js';

describe('SuperAdminProvisioningService', () => {
  const targetUserId = '11111111-1111-4111-8111-111111111111';

  const roleId = '22222222-2222-4222-8222-222222222222';

  const input = {
    targetUserId,
  };

  const target = {
    id: targetUserId,

    status: UserStatus.ACTIVE,

    emailVerifiedAt: new Date(),
  };

  const transaction = {
    $executeRaw: vi.fn(),

    role: {
      findUnique: vi.fn(),
    },

    userRole: {
      findUnique: vi.fn(),

      count: vi.fn(),
    },
  };

  const prisma = {
    $transaction: vi.fn(),
  };

  const repository = {
    lockUsers: vi.fn(),

    hasCredential: vi.fn(),

    assignRole: vi.fn(),
  };

  const audit = {
    recordSuperAdminProvisioning: vi.fn(),
  };

  const invalidation = {
    invalidate: vi.fn(),
  };

  let service: SuperAdminProvisioningService;

  beforeEach(() => {
    vi.resetAllMocks();

    transaction.$executeRaw.mockResolvedValue(0);

    prisma.$transaction.mockImplementation(
      async (operation: (tx: Prisma.TransactionClient) => Promise<unknown>) =>
        operation(transaction as unknown as Prisma.TransactionClient),
    );

    repository.lockUsers.mockResolvedValue([target]);

    repository.hasCredential.mockResolvedValue(true);

    repository.assignRole.mockResolvedValue(true);

    transaction.role.findUnique.mockResolvedValue({
      id: roleId,

      code: RoleCode.SUPER_ADMIN,

      permissions: [
        IDENTITY_PERMISSION.ROLE_READ,
        IDENTITY_PERMISSION.ROLE_ASSIGN,
        IDENTITY_PERMISSION.ROLE_REVOKE,
      ].map((code) => ({
        permission: {
          code,
        },
      })),
    });

    transaction.userRole.findUnique.mockResolvedValue(null);

    transaction.userRole.count.mockResolvedValue(0);

    invalidation.invalidate.mockResolvedValue(2);

    audit.recordSuperAdminProvisioning.mockResolvedValue(undefined);

    service = new SuperAdminProvisioningService(
      prisma as unknown as PrismaService,

      repository as unknown as RoleManagementRepository,

      audit as unknown as SecurityAuditService,

      invalidation as unknown as RoleSessionInvalidationService,
    );
  });

  it('provisions the initial SUPER_ADMIN', async () => {
    await expect(service.provision(input)).resolves.toEqual({
      success: true,

      userId: targetUserId,

      changed: true,

      revokedSessions: 2,
    });

    expect(repository.assignRole).toHaveBeenCalledWith(
      transaction,
      targetUserId,
      roleId,
    );
  });

  it('rejects invalid identifiers', async () => {
    await expect(
      service.provision({
        targetUserId: 'invalid',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('acquires advisory lock before user locks', async () => {
    await service.provision(input);

    expect(transaction.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
      repository.lockUsers.mock.invocationCallOrder[0],
    );
  });

  it('rejects missing users', async () => {
    repository.lockUsers.mockResolvedValue([]);

    await expect(service.provision(input)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it.each([
    UserStatus.SUSPENDED,
    UserStatus.DEACTIVATED,
    UserStatus.PENDING_VERIFICATION,
  ])('rejects user status %s', async (status) => {
    repository.lockUsers.mockResolvedValue([
      {
        ...target,
        status,
      },
    ]);

    await expect(service.provision(input)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rejects unverified users', async () => {
    repository.lockUsers.mockResolvedValue([
      {
        ...target,

        emailVerifiedAt: null,
      },
    ]);

    await expect(service.provision(input)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('requires existing credentials', async () => {
    repository.hasCredential.mockResolvedValue(false);

    await expect(service.provision(input)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('requires a seeded SUPER_ADMIN role', async () => {
    transaction.role.findUnique.mockResolvedValue(null);

    await expect(service.provision(input)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('requires configured administrative permissions', async () => {
    transaction.role.findUnique.mockResolvedValue({
      id: roleId,

      permissions: [],
    });

    await expect(service.provision(input)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(repository.assignRole).not.toHaveBeenCalled();
  });

  it('prevents provisioning a second SUPER_ADMIN', async () => {
    transaction.userRole.count.mockResolvedValue(1);

    await expect(service.provision(input)).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(repository.assignRole).not.toHaveBeenCalled();
  });

  it('returns no change for the already provisioned user', async () => {
    transaction.userRole.findUnique.mockResolvedValue({
      userId: targetUserId,
    });

    await expect(service.provision(input)).resolves.toEqual({
      success: true,

      userId: targetUserId,

      changed: false,

      revokedSessions: 0,
    });

    expect(invalidation.invalidate).not.toHaveBeenCalled();

    expect(audit.recordSuperAdminProvisioning).not.toHaveBeenCalled();
  });

  it('rejects unexpected assignment conflicts', async () => {
    repository.assignRole.mockResolvedValue(false);

    await expect(service.provision(input)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('invalidates sessions within the provisioning transaction', async () => {
    await service.provision(input);

    expect(invalidation.invalidate).toHaveBeenCalledExactlyOnceWith(
      transaction,
      targetUserId,
    );
  });

  it('records the system provisioning audit event', async () => {
    await service.provision(input);

    expect(audit.recordSuperAdminProvisioning).toHaveBeenCalledExactlyOnceWith(
      transaction,

      {
        targetUserId,
      },
    );
  });

  it('rejects transaction on session invalidation failure', async () => {
    invalidation.invalidate.mockRejectedValue(new Error('Invalidation failed'));

    await expect(service.provision(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );

    expect(audit.recordSuperAdminProvisioning).not.toHaveBeenCalled();
  });

  it('rejects transaction on audit failure', async () => {
    audit.recordSuperAdminProvisioning.mockRejectedValue(
      new Error('Audit failed'),
    );

    await expect(service.provision(input)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('sanitizes infrastructure errors', async () => {
    prisma.$transaction.mockRejectedValue(
      new Error('Sensitive database information'),
    );

    await expect(service.provision(input)).rejects.toThrow(
      'SUPER_ADMIN provisioning temporarily unavailable',
    );
  });
});
