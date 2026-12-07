import {
  BadRequestException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RoleCode, UserStatus } from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import type { SecurityAuditService } from '../../security-audit/services/security-audit.service.js';

import { SuperAdminProvisioningService } from './super-admin-provisioning.service.js';

describe('SuperAdminProvisioningService', () => {
  const userId = '11111111-1111-4111-8111-111111111111';

  const roleId = '22222222-2222-4222-8222-222222222222';

  const otherUserId = '33333333-3333-4333-8333-333333333333';

  const activeUser = {
    id: userId,

    email: 'admin@example.test',

    status: UserStatus.ACTIVE,

    emailVerifiedAt: new Date(),
  };

  const tx = {
    $queryRaw: vi.fn(),

    $executeRaw: vi.fn(),

    credential: {
      findUnique: vi.fn(),
    },

    role: {
      findUnique: vi.fn(),
    },

    userRole: {
      findUnique: vi.fn(),

      findFirst: vi.fn(),

      create: vi.fn(),
    },

    securityAuditEvent: {
      findFirst: vi.fn(),
    },
    superAdminBootstrapState: {
      findUnique: vi.fn(),
    },
  };

  const prisma = {
    $transaction: vi.fn(),
  };

  const audit = {
    recordSuperAdminProvisioning: vi.fn(),
  };

  let service: SuperAdminProvisioningService;

  beforeEach(() => {
    vi.resetAllMocks();

    vi.stubEnv('NODE_ENV', 'test');

    tx.$queryRaw.mockImplementation(async (strings: TemplateStringsArray) => {
      const sql = strings.join(' ');

      if (sql.includes('pg_advisory_xact_lock')) {
        return [{ acquired: 1 }];
      }

      return [activeUser];
    });

    tx.$executeRaw.mockImplementation(async (strings: TemplateStringsArray) => {
      const sql = strings.join(' ');

      return sql.includes('UPDATE sessions') ? 2 : 0;
    });

    tx.credential.findUnique.mockResolvedValue({
      id: 'credential-id',
    });

    tx.role.findUnique.mockResolvedValue({
      id: roleId,
    });

    tx.userRole.findUnique.mockResolvedValue(null);

    tx.userRole.findFirst.mockResolvedValue(null);

    tx.securityAuditEvent.findFirst.mockResolvedValue(null);

    tx.userRole.create.mockResolvedValue({
      userId,
      roleId,
    });

    audit.recordSuperAdminProvisioning.mockResolvedValue(undefined);

    prisma.$transaction.mockImplementation(
      async (operation: (transaction: typeof tx) => Promise<unknown>) =>
        operation(tx),
    );

    service = new SuperAdminProvisioningService(
      prisma as unknown as PrismaService,

      audit as unknown as SecurityAuditService,
    );
    tx.superAdminBootstrapState.findUnique.mockResolvedValue(null);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('provisions the first SUPER_ADMIN', async () => {
    await expect(service.provision({ userId })).resolves.toEqual({
      success: true,

      userId,

      changed: true,

      revokedSessions: 2,
    });

    expect(tx.userRole.create).toHaveBeenCalledExactlyOnceWith({
      data: {
        userId,

        roleId,
      },
    });
  });

  it('looks up the SUPER_ADMIN role', async () => {
    await service.provision({ userId });

    expect(tx.role.findUnique).toHaveBeenCalledWith({
      where: {
        code: RoleCode.SUPER_ADMIN,
      },

      select: {
        id: true,
      },
    });
  });

  it('records a system provisioning audit event', async () => {
    await service.provision({ userId });

    expect(audit.recordSuperAdminProvisioning).toHaveBeenCalledExactlyOnceWith(
      tx,

      {
        targetUserId: userId,
      },
    );
  });

  it('revokes existing sessions on promotion', async () => {
    await service.provision({ userId });

    const queries = tx.$executeRaw.mock.calls.map(([strings]) =>
      strings.join(' '),
    );

    expect(
      queries.some(
        (sql) =>
          sql.includes('UPDATE sessions') && sql.includes('SECURITY_POLICY'),
      ),
    ).toBe(true);
  });

  it('is idempotent for an existing assignment', async () => {
    tx.userRole.findUnique.mockResolvedValue({ userId });

    await expect(service.provision({ userId })).resolves.toEqual({
      success: true,

      userId,

      changed: false,

      revokedSessions: 0,
    });

    expect(tx.userRole.create).not.toHaveBeenCalled();

    expect(audit.recordSuperAdminProvisioning).not.toHaveBeenCalled();
  });

  it('rejects provisioning another SUPER_ADMIN', async () => {
    tx.userRole.findFirst.mockResolvedValue({
      userId: otherUserId,
    });

    await expect(service.provision({ userId })).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(tx.userRole.create).not.toHaveBeenCalled();
  });

  it('rejects provisioning after historical bootstrap', async () => {
    tx.securityAuditEvent.findFirst.mockResolvedValue({
      id: 'existing-audit-event',
    });

    await expect(service.provision({ userId })).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(tx.userRole.create).not.toHaveBeenCalled();
  });

  it('rejects a nonexistent user', async () => {
    tx.$queryRaw.mockImplementation(async (strings: TemplateStringsArray) =>
      strings.join(' ').includes('pg_advisory_xact_lock')
        ? [{ acquired: 1 }]
        : [],
    );

    await expect(service.provision({ userId })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it.each([
    UserStatus.PENDING_VERIFICATION,

    UserStatus.SUSPENDED,

    UserStatus.DEACTIVATED,
  ])('rejects account status %s', async (status) => {
    tx.$queryRaw.mockImplementation(async (strings: TemplateStringsArray) =>
      strings.join(' ').includes('pg_advisory_xact_lock')
        ? [{ acquired: 1 }]
        : [
            {
              ...activeUser,

              status,
            },
          ],
    );

    await expect(service.provision({ userId })).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rejects an unverified account', async () => {
    tx.$queryRaw.mockImplementation(async (strings: TemplateStringsArray) =>
      strings.join(' ').includes('pg_advisory_xact_lock')
        ? [{ acquired: 1 }]
        : [
            {
              ...activeUser,

              emailVerifiedAt: null,
            },
          ],
    );

    await expect(service.provision({ userId })).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rejects an account without email', async () => {
    tx.$queryRaw.mockImplementation(async (strings: TemplateStringsArray) =>
      strings.join(' ').includes('pg_advisory_xact_lock')
        ? [{ acquired: 1 }]
        : [
            {
              ...activeUser,

              email: null,
            },
          ],
    );

    await expect(service.provision({ userId })).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rejects accounts without credentials', async () => {
    tx.credential.findUnique.mockResolvedValue(null);

    await expect(service.provision({ userId })).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rejects missing SUPER_ADMIN configuration', async () => {
    tx.role.findUnique.mockResolvedValue(null);

    await expect(service.provision({ userId })).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('rejects invalid identifiers before database access', async () => {
    await expect(
      service.provision({
        userId: 'invalid',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects production provisioning', async () => {
    vi.stubEnv('NODE_ENV', 'production');

    await expect(service.provision({ userId })).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );

    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('propagates audit failure to the transaction', async () => {
    audit.recordSuperAdminProvisioning.mockRejectedValue(
      new Error('Audit failure'),
    );

    await expect(service.provision({ userId })).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('sanitizes database errors', async () => {
    prisma.$transaction.mockRejectedValue(
      new Error('Sensitive database error'),
    );

    await expect(service.provision({ userId })).rejects.toThrow(
      'SUPER_ADMIN provisioning temporarily unavailable',
    );
  });
  it('rejects bootstrap even after audit history is removed', async () => {
    tx.superAdminBootstrapState.findUnique.mockResolvedValue({ id: 1 });

    tx.securityAuditEvent.findFirst.mockResolvedValue(null);

    tx.userRole.findFirst.mockResolvedValue(null);

    await expect(service.provision({ userId })).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(tx.userRole.create).not.toHaveBeenCalled();
  });
});
