import type { Prisma } from '../../../generated/prisma/client.js';

import { RoleCode, UserStatus } from '../../../generated/prisma/enums.js';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ADMIN_USER_DETAILS_SELECT,
  ADMIN_USER_SUMMARY_SELECT,
} from '../constants/admin-user-selection.constants.js';

import { UserAdministrationRepository } from './user-administration.repository.js';

describe('UserAdministrationRepository', () => {
  const userId = '11111111-1111-4111-8111-111111111111';

  const now = new Date();

  const record = {
    id: userId,

    email: 'user@example.test',

    displayName: 'Test User',

    status: UserStatus.ACTIVE,

    emailVerifiedAt: now,

    createdAt: now,

    updatedAt: now,

    roles: [],

    credential: null,
  };

  const transaction = {
    user: {
      findMany: vi.fn(),

      count: vi.fn(),

      findFirst: vi.fn(),
    },
  };

  const tx = transaction as unknown as Prisma.TransactionClient;

  const repository = new UserAdministrationRepository();

  const actorRoles = [RoleCode.SUPER_ADMIN];

  beforeEach(() => {
    vi.resetAllMocks();

    transaction.user.findMany.mockResolvedValue([record]);

    transaction.user.count.mockResolvedValue(1);

    transaction.user.findFirst.mockResolvedValue(record);
  });

  it('returns paginated users', async () => {
    const result = await repository.list(
      tx,

      {
        limit: 20,

        offset: 0,
      },

      actorRoles,
    );

    expect(result.items).toHaveLength(1);

    expect(result.pagination).toEqual({
      limit: 20,

      offset: 0,

      total: 1,

      hasMore: false,
    });
  });

  it('uses bounded deterministic pagination', async () => {
    await repository.list(
      tx,

      {
        limit: 10,

        offset: 20,
      },

      actorRoles,
    );

    expect(transaction.user.findMany).toHaveBeenCalledWith({
      where: {
        AND: [{ childProfile: { is: null } }, { deletedAt: null }],
      },

      select: ADMIN_USER_SUMMARY_SELECT,

      orderBy: [
        {
          createdAt: 'desc',
        },
        {
          id: 'desc',
        },
      ],

      skip: 20,

      take: 10,
    });
  });

  it('uses identical visibility filters for listing and count', async () => {
    await repository.list(
      tx,

      {
        limit: 20,

        offset: 0,

        status: UserStatus.ACTIVE,
      },

      [RoleCode.ADMIN],
      ['learning.access'],
    );

    const listArguments = transaction.user.findMany.mock.calls[0][0];

    const countArguments = transaction.user.count.mock.calls[0][0];

    expect(countArguments.where).toEqual(listArguments.where);
  });

  it('indicates additional records', async () => {
    transaction.user.count.mockResolvedValue(100);

    const result = await repository.list(
      tx,

      {
        limit: 1,

        offset: 0,
      },

      actorRoles,
    );

    expect(result.pagination.hasMore).toBe(true);
  });

  it('handles empty results', async () => {
    transaction.user.findMany.mockResolvedValue([]);

    transaction.user.count.mockResolvedValue(0);

    const result = await repository.list(
      tx,

      {
        limit: 20,

        offset: 0,
      },

      actorRoles,
    );

    expect(result.items).toEqual([]);

    expect(result.pagination.total).toBe(0);

    expect(result.pagination.hasMore).toBe(false);
  });

  it('returns user details', async () => {
    const result = await repository.findById(
      tx,

      userId,

      actorRoles,
    );

    expect(result).toMatchObject({
      id: userId,

      hasCredential: false,
    });
  });

  it('returns null for missing or invisible users', async () => {
    transaction.user.findFirst.mockResolvedValue(null);

    await expect(
      repository.findById(
        tx,

        userId,

        [RoleCode.ADMIN],
        ['learning.access'],
      ),
    ).resolves.toBeNull();
  });

  it('enforces visibility restrictions in detail queries', async () => {
    await repository.findById(
      tx,

      userId,

      [RoleCode.ADMIN],
      ['learning.access'],
    );

    expect(transaction.user.findFirst).toHaveBeenCalledWith({
      where: {
        AND: [
          {
            id: userId,
            deletedAt: null,
          },
          {
            childProfile: { is: null },
            roles: {
              none: {
                role: {
                  OR: [
                    {
                      code: {
                        in: [RoleCode.ADMIN, RoleCode.SUPER_ADMIN],
                      },
                    },
                    {
                      permissions: {
                        some: {
                          permission: {
                            code: {
                              notIn: [
                                'guardian.audit.read',
                                'guardian.children.create',
                                'guardian.children.delete',
                                'guardian.children.deleted.list',
                                'guardian.children.manage',
                                'guardian.children.read',
                                'guardian.children.restore',
                                'guardian.children.update',
                                'guardian.consent.declare',
                                'guardian.consent.read',
                                'guardian.consent.withdraw',
                                'learning.access',
                                'profile.read.self',
                                'profile.update.self',
                              ],
                            },
                          },
                        },
                      },
                    },
                  ],
                },
              },
            },
          },
        ],
      },

      select: ADMIN_USER_DETAILS_SELECT,
    });
  });

  it('rejects unauthorized actors before database access', async () => {
    await expect(
      repository.list(
        tx,

        {
          limit: 20,

          offset: 0,
        },

        [RoleCode.STUDENT],
      ),
    ).rejects.toThrow();

    expect(transaction.user.findMany).not.toHaveBeenCalled();

    expect(transaction.user.count).not.toHaveBeenCalled();
  });

  it('propagates database failures to the service layer', async () => {
    transaction.user.findMany.mockRejectedValue(
      new Error('Database unavailable'),
    );

    await expect(
      repository.list(
        tx,

        {
          limit: 20,

          offset: 0,
        },

        actorRoles,
      ),
    ).rejects.toThrow('Database unavailable');
  });
});
