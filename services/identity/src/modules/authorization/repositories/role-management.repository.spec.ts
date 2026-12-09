import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { Prisma } from '../../../generated/prisma/client.js';

import { RoleCode, UserStatus } from '../../../generated/prisma/enums.js';

import { IDENTITY_PERMISSION } from '../constants/permission.constants.js';

import { RoleManagementRepository } from './role-management.repository.js';

describe('RoleManagementRepository', () => {
  const queryRaw = vi.fn();

  const roleFindUnique = vi.fn();

  const userRoleFindMany = vi.fn();

  const userRoleCreateMany = vi.fn();

  const userRoleDeleteMany = vi.fn();

  const userRoleCount = vi.fn();

  const credentialFindUnique = vi.fn();

  const transaction = {
    $queryRaw: queryRaw,

    role: {
      findUnique: roleFindUnique,
    },

    userRole: {
      findMany: userRoleFindMany,

      createMany: userRoleCreateMany,

      deleteMany: userRoleDeleteMany,

      count: userRoleCount,
    },

    credential: {
      findUnique: credentialFindUnique,
    },
  } as unknown as Prisma.TransactionClient;

  const userId = '11111111-1111-4111-8111-111111111111';

  const targetUserId = '22222222-2222-4222-8222-222222222222';

  const sessionId = '33333333-3333-4333-8333-333333333333';

  const deviceId = '44444444-4444-4444-8444-444444444444';

  const roleId = '55555555-5555-4555-8555-555555555555';

  let repository: RoleManagementRepository;

  beforeEach(() => {
    vi.resetAllMocks();

    repository = new RoleManagementRepository();
  });

  it('locks actor and target users in deterministic order', async () => {
    queryRaw.mockResolvedValue([]);

    await repository.lockUsers(
      transaction,

      userId,

      targetUserId,
    );

    const [strings, actor, target] = queryRaw.mock.calls[0];

    const sql = strings.join('?');

    expect(sql).toContain('ORDER BY id');

    expect(sql).toContain('FOR UPDATE');

    expect(actor).toBe(userId);

    expect(target).toBe(targetUserId);
  });

  it('locks the device before locking the session', async () => {
    queryRaw
      .mockResolvedValueOnce([{ id: deviceId }])
      .mockResolvedValueOnce([{ id: sessionId }]);

    await expect(
      repository.hasActiveSession(
        transaction,

        userId,

        sessionId,
      ),
    ).resolves.toBe(true);

    expect(queryRaw.mock.calls[0][0].join('?')).toContain(
      'FOR UPDATE OF device',
    );

    expect(queryRaw.mock.calls[1][0].join('?')).toContain(
      'FOR UPDATE OF session',
    );
  });

  it('rejects missing or revoked devices', async () => {
    queryRaw.mockResolvedValueOnce([]);

    await expect(
      repository.hasActiveSession(
        transaction,

        userId,

        sessionId,
      ),
    ).resolves.toBe(false);

    expect(queryRaw).toHaveBeenCalledTimes(1);
  });

  it('rejects inactive sessions', async () => {
    queryRaw
      .mockResolvedValueOnce([{ id: deviceId }])
      .mockResolvedValueOnce([]);

    await expect(
      repository.hasActiveSession(
        transaction,

        userId,

        sessionId,
      ),
    ).resolves.toBe(false);
  });

  it('checks session inactivity and absolute expiration', async () => {
    queryRaw
      .mockResolvedValueOnce([{ id: deviceId }])
      .mockResolvedValueOnce([]);

    await repository.hasActiveSession(
      transaction,

      userId,

      sessionId,
    );

    const sql = queryRaw.mock.calls[1][0].join('?');

    expect(sql).toContain('session.expires_at > clock_timestamp()');

    expect(sql).toContain('session.absolute_expires_at > clock_timestamp()');

    expect(sql).toContain("session.status = 'ACTIVE'");

    expect(sql).toContain('session.revoked_at IS NULL');
  });

  it('resolves roles without permission mappings', async () => {
    queryRaw.mockResolvedValue([
      {
        roleCode: RoleCode.SUPPORT_AGENT,

        permissionCode: null,
      },
    ]);

    await expect(
      repository.resolveAuthorization(
        transaction,

        userId,
      ),
    ).resolves.toEqual({
      roles: [RoleCode.SUPPORT_AGENT],

      permissions: [],
    });
  });

  it('deduplicates and sorts effective authorization', async () => {
    queryRaw.mockResolvedValue([
      {
        roleCode: RoleCode.STUDENT,

        permissionCode: IDENTITY_PERMISSION.PROFILE_READ_SELF,
      },
      {
        roleCode: RoleCode.PARENT,

        permissionCode: IDENTITY_PERMISSION.PROFILE_READ_SELF,
      },
      {
        roleCode: RoleCode.STUDENT,

        permissionCode: IDENTITY_PERMISSION.LEARNING_ACCESS,
      },
    ]);

    await expect(
      repository.resolveAuthorization(
        transaction,

        userId,
      ),
    ).resolves.toEqual({
      roles: [RoleCode.PARENT, RoleCode.STUDENT],

      permissions: [
        IDENTITY_PERMISSION.LEARNING_ACCESS,
        IDENTITY_PERMISSION.PROFILE_READ_SELF,
      ],
    });
  });

  it('returns empty authorization for missing assignments', async () => {
    queryRaw.mockResolvedValue([]);

    await expect(
      repository.resolveAuthorization(
        transaction,

        userId,
      ),
    ).resolves.toEqual({
      roles: [],

      permissions: [],
    });
  });

  it('returns immutable authorization snapshots', async () => {
    queryRaw.mockResolvedValue([]);

    const result = await repository.resolveAuthorization(
      transaction,

      userId,
    );

    expect(Object.isFrozen(result)).toBe(true);

    expect(Object.isFrozen(result.roles)).toBe(true);

    expect(Object.isFrozen(result.permissions)).toBe(true);
  });

  it('retrieves roles by code', async () => {
    roleFindUnique.mockResolvedValue({
      id: roleId,

      code: RoleCode.STUDENT,
    });

    await repository.findRole(
      transaction,

      RoleCode.STUDENT,
    );

    expect(roleFindUnique).toHaveBeenCalledWith({
      where: {
        code: RoleCode.STUDENT,
      },

      select: {
        id: true,

        code: true,

        permissions: {
          select: {
            permission: {
              select: {
                code: true,
              },
            },
          },
        },
      },
    });
  });

  it('lists allowlisted role assignment properties', async () => {
    const assignedAt = new Date();

    userRoleFindMany.mockResolvedValue([
      {
        assignedAt,

        role: {
          code: RoleCode.STUDENT,

          name: 'Student',
        },
      },
    ]);

    await expect(
      repository.listUserRoles(
        transaction,

        userId,
      ),
    ).resolves.toEqual([
      {
        code: RoleCode.STUDENT,

        name: 'Student',

        assignedAt,
      },
    ]);
  });

  it('assigns roles idempotently', async () => {
    userRoleCreateMany.mockResolvedValue({
      count: 1,
    });

    await expect(
      repository.assignRole(
        transaction,

        userId,

        roleId,
      ),
    ).resolves.toBe(true);

    expect(userRoleCreateMany).toHaveBeenCalledWith({
      data: [
        {
          userId,

          roleId,
        },
      ],

      skipDuplicates: true,
    });
  });

  it('returns false for an existing role assignment', async () => {
    userRoleCreateMany.mockResolvedValue({
      count: 0,
    });

    await expect(
      repository.assignRole(
        transaction,

        userId,

        roleId,
      ),
    ).resolves.toBe(false);
  });

  it('revokes existing role assignments', async () => {
    userRoleDeleteMany.mockResolvedValue({
      count: 1,
    });

    await expect(
      repository.revokeRole(
        transaction,

        userId,

        roleId,
      ),
    ).resolves.toBe(true);
  });

  it('returns false for missing role assignments', async () => {
    userRoleDeleteMany.mockResolvedValue({
      count: 0,
    });

    await expect(
      repository.revokeRole(
        transaction,

        userId,

        roleId,
      ),
    ).resolves.toBe(false);
  });

  it('counts other eligible super administrators', async () => {
    userRoleCount.mockResolvedValue(2);

    await expect(
      repository.countOtherActiveSuperAdministrators(
        transaction,

        targetUserId,
      ),
    ).resolves.toBe(2);

    expect(userRoleCount).toHaveBeenCalledWith({
      where: {
        userId: {
          not: targetUserId,
        },

        role: {
          code: RoleCode.SUPER_ADMIN,
        },

        user: {
          status: UserStatus.ACTIVE,

          emailVerifiedAt: {
            not: null,
          },

          credential: {
            isNot: null,
          },
        },
      },
    });
  });

  it('recognizes users with credentials', async () => {
    credentialFindUnique.mockResolvedValue({
      id: 'credential-id',
    });

    await expect(
      repository.hasCredential(
        transaction,

        userId,
      ),
    ).resolves.toBe(true);
  });

  it('recognizes users without credentials', async () => {
    credentialFindUnique.mockResolvedValue(null);

    await expect(
      repository.hasCredential(
        transaction,

        userId,
      ),
    ).resolves.toBe(false);
  });
});
