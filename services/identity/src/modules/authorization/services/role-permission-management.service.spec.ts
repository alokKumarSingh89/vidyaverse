import { beforeEach, describe, expect, it, vi } from 'vitest';

import { RoleCode, UserStatus } from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import type { RoleManagementRepository } from '../repositories/role-management.repository.js';

import type { RolePermissionRepository } from '../repositories/role-permission.repository.js';

import type { RolePermissionInvalidationService } from './role-permission-invalidation.service.js';

import type { RolePermissionAuditService } from './role-permission-audit.service.js';

const mocks = vi.hoisted(() => ({
  lock: vi.fn(),
  consume: vi.fn(),
  secret: vi.fn(),
}));

vi.mock('../utils/authorization-lock.util.js', () => ({
  acquireRoleManagementLock: mocks.lock,
}));

vi.mock('../../step-up/utils/consume-step-up-authorization.util.js', () => ({
  consumeStepUpAuthorization: mocks.consume,
}));

vi.mock('../../step-up/utils/step-up-secret.util.js', () => ({
  getStepUpSecret: mocks.secret,
}));

import { RolePermissionManagementService } from './role-permission-management.service.js';

describe('Role permission management service', () => {
  const actorUserId = '11111111-1111-4111-8111-111111111111';

  const transaction = {};

  const input = {
    actorUserId,
    actorSessionId: '22222222-2222-4222-8222-222222222222',
    roleCode: RoleCode.ADMIN,
    expectedPermissions: ['curriculum.read'],
    permissions: ['curriculum.read', 'curriculum.create'],
    authorization: 'test-authorization',
  };

  const prisma = {
    $transaction: vi.fn(),
  };

  const roles = {
    lockUsers: vi.fn(),
    hasActiveSession: vi.fn(),
    resolveAuthorization: vi.fn(),
  };

  const repository = {
    findRole: vi.fn(),
    resolvePermissions: vi.fn(),
    grant: vi.fn(),
    revoke: vi.fn(),
  };

  const invalidation = {
    invalidate: vi.fn(),
  };

  const audit = {
    record: vi.fn(),
  };

  const service = new RolePermissionManagementService(
    prisma as unknown as PrismaService,
    roles as unknown as RoleManagementRepository,
    repository as unknown as RolePermissionRepository,
    invalidation as unknown as RolePermissionInvalidationService,
    audit as unknown as RolePermissionAuditService,
  );

  beforeEach(() => {
    vi.resetAllMocks();

    prisma.$transaction.mockImplementation(
      async (operation: (tx: object) => Promise<unknown>) =>
        operation(transaction),
    );

    roles.lockUsers.mockResolvedValue([
      {
        id: actorUserId,
        status: UserStatus.ACTIVE,
        emailVerifiedAt: new Date(),
      },
    ]);

    roles.hasActiveSession.mockResolvedValue(true);

    roles.resolveAuthorization.mockResolvedValue({
      roles: [RoleCode.SUPER_ADMIN],
      permissions: ['identity.role.read', 'identity.permission.read'],
    });

    repository.findRole.mockResolvedValue({
      id: 'role-id',
      code: RoleCode.ADMIN,
      permissions: [
        {
          permission: {
            id: 'read-id',
            code: 'curriculum.read',
          },
        },
      ],
    });

    repository.resolvePermissions.mockResolvedValue([
      {
        id: 'read-id',
        code: 'curriculum.read',
      },
      {
        id: 'create-id',
        code: 'curriculum.create',
      },
    ]);

    repository.grant.mockResolvedValue(1);
    repository.revoke.mockResolvedValue(0);

    invalidation.invalidate.mockResolvedValue({
      affectedUsers: 3,
      revokedSessions: 2,
    });

    mocks.secret.mockReturnValue(Buffer.alloc(32));
  });

  it('grants permissions and records audit', async () => {
    const result = await service.update(input);

    expect(result.changed).toBe(true);
    expect(result.added).toEqual(['curriculum.create']);

    expect(repository.grant).toHaveBeenCalledWith(transaction, 'role-id', [
      'create-id',
    ]);

    expect(invalidation.invalidate).toHaveBeenCalledWith(
      transaction,
      'role-id',
    );

    expect(audit.record).toHaveBeenCalledOnce();
  });

  it('rejects ordinary administrators', async () => {
    roles.resolveAuthorization.mockResolvedValue({
      roles: [RoleCode.ADMIN],
      permissions: ['identity.role.read', 'identity.permission.read'],
    });

    await expect(service.update(input)).rejects.toMatchObject({
      status: 403,
    });

    expect(repository.grant).not.toHaveBeenCalled();
  });

  it('protects super administrator permissions', async () => {
    await expect(
      service.update({
        ...input,
        roleCode: RoleCode.SUPER_ADMIN,
      }),
    ).rejects.toMatchObject({
      status: 403,
    });

    expect(repository.grant).not.toHaveBeenCalled();
  });

  it('rejects stale permission snapshots', async () => {
    await expect(
      service.update({
        ...input,
        expectedPermissions: [],
      }),
    ).rejects.toMatchObject({
      status: 409,
    });

    expect(mocks.consume).not.toHaveBeenCalled();
  });

  it('rejects inactive administrator sessions', async () => {
    roles.hasActiveSession.mockResolvedValue(false);

    await expect(service.update(input)).rejects.toMatchObject({
      status: 403,
    });

    expect(repository.grant).not.toHaveBeenCalled();
  });

  it('does not mutate permissions when authorization fails', async () => {
    mocks.consume.mockRejectedValue(new Error('Invalid authorization'));

    await expect(service.update(input)).rejects.toThrow(
      'Invalid authorization',
    );

    expect(repository.grant).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('binds authorization to a request digest', async () => {
    await service.update(input);

    expect(mocks.consume).toHaveBeenCalledWith(
      transaction,
      expect.any(Buffer),
      expect.objectContaining({
        operation: 'UPDATE_ROLE_PERMISSIONS',
        roleCode: RoleCode.ADMIN,
        requestDigest: expect.stringMatching(/^[a-f0-9]{64}$/),
      }),
    );
  });

  it('propagates audit failures to the transaction', async () => {
    audit.record.mockRejectedValue(new Error('Audit unavailable'));

    await expect(service.update(input)).rejects.toThrow('Audit unavailable');
  });
});
