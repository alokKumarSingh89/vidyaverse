import {
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { UserStatus } from '../../../generated/prisma/enums.js';

import type { PrismaService } from '../../database/prisma.service.js';

import { IDENTITY_ROLE } from '../constants/role.constants.js';

import { IDENTITY_PERMISSION } from '../constants/permission.constants.js';

import { AUTHORIZATION_MATCH_MODE } from '../constants/authorization.constants.js';

import { AuthorizationService } from './authorization.service.js';

describe('AuthorizationService', () => {
  const userId = 'c0a80101-0000-4000-8000-000000000001';

  const prisma = {
    user: {
      findUnique: vi.fn(),
    },
  };

  let service: AuthorizationService;

  function createUser() {
    return {
      id: userId,

      status: UserStatus.ACTIVE,

      emailVerifiedAt: new Date(),

      roles: [
        {
          role: {
            code: IDENTITY_ROLE.ADMIN,

            permissions: [
              {
                permission: {
                  code: IDENTITY_PERMISSION.USER_READ,
                },
              },

              {
                permission: {
                  code: IDENTITY_PERMISSION.USER_LIST,
                },
              },
            ],
          },
        },

        {
          role: {
            code: IDENTITY_ROLE.SUPPORT_AGENT,

            permissions: [
              {
                permission: {
                  code: IDENTITY_PERMISSION.USER_READ,
                },
              },

              {
                permission: {
                  code: IDENTITY_PERMISSION.SESSION_READ,
                },
              },
            ],
          },
        },
      ],
    };
  }

  beforeEach(() => {
    vi.resetAllMocks();

    prisma.user.findUnique.mockResolvedValue(createUser());

    service = new AuthorizationService(prisma as unknown as PrismaService);
  });

  it('resolves the authenticated user', async () => {
    const result = await service.resolve(userId);

    expect(result.userId).toBe(userId);
  });

  it('resolves all assigned roles', async () => {
    const result = await service.resolve(userId);

    expect(result.roles).toEqual([
      IDENTITY_ROLE.ADMIN,

      IDENTITY_ROLE.SUPPORT_AGENT,
    ]);
  });

  it('combines permissions across roles', async () => {
    const result = await service.resolve(userId);

    expect(result.permissions).toEqual([
      IDENTITY_PERMISSION.SESSION_READ,

      IDENTITY_PERMISSION.USER_LIST,

      IDENTITY_PERMISSION.USER_READ,
    ]);
  });

  it('removes duplicate permissions', async () => {
    const result = await service.resolve(userId);

    expect(result.permissions).toHaveLength(3);
  });

  it('returns immutable authorization data', async () => {
    const result = await service.resolve(userId);

    expect(Object.isFrozen(result)).toBe(true);

    expect(Object.isFrozen(result.roles)).toBe(true);

    expect(Object.isFrozen(result.permissions)).toBe(true);
  });

  it('queries the requested user only', async () => {
    await service.resolve(userId);

    expect(prisma.user.findUnique).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        where: {
          id: userId,
        },
      }),
    );
  });

  it('does not select credentials', async () => {
    await service.resolve(userId);

    const query = prisma.user.findUnique.mock.calls[0][0];

    expect(query.select).not.toHaveProperty('credential');

    expect(query.select).not.toHaveProperty('sessions');

    expect(query.select).not.toHaveProperty('email');
  });

  it('rejects a missing user', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(service.resolve(userId)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it.each([
    UserStatus.PENDING_VERIFICATION,

    UserStatus.SUSPENDED,

    UserStatus.DEACTIVATED,
  ])('rejects a user with status %s', async (status) => {
    prisma.user.findUnique.mockResolvedValue({
      ...createUser(),

      status,
    });

    await expect(service.resolve(userId)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('rejects unverified users', async () => {
    prisma.user.findUnique.mockResolvedValue({
      ...createUser(),

      emailVerifiedAt: null,
    });

    await expect(service.resolve(userId)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('supports users without assigned roles', async () => {
    prisma.user.findUnique.mockResolvedValue({
      ...createUser(),

      roles: [],
    });

    await expect(service.resolve(userId)).resolves.toEqual({
      userId,

      roles: [],

      permissions: [],
    });
  });

  it('authorizes a granted role', async () => {
    await expect(
      service.authorize(userId, {
        roles: {
          mode: AUTHORIZATION_MATCH_MODE.ANY,

          values: [IDENTITY_ROLE.ADMIN],
        },
      }),
    ).resolves.toMatchObject({
      userId,
    });
  });

  it('rejects an unassigned role', async () => {
    await expect(
      service.authorize(userId, {
        roles: {
          mode: AUTHORIZATION_MATCH_MODE.ANY,

          values: [IDENTITY_ROLE.SUPER_ADMIN],
        },
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('authorizes granted permissions', async () => {
    await expect(
      service.authorize(userId, {
        permissions: {
          mode: AUTHORIZATION_MATCH_MODE.ALL,

          values: [
            IDENTITY_PERMISSION.USER_READ,

            IDENTITY_PERMISSION.SESSION_READ,
          ],
        },
      }),
    ).resolves.toMatchObject({
      userId,
    });
  });

  it('rejects missing permissions', async () => {
    await expect(
      service.authorize(userId, {
        permissions: {
          mode: AUTHORIZATION_MATCH_MODE.ALL,

          values: [IDENTITY_PERMISSION.ROLE_ASSIGN],
        },
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('does not bypass permissions for super administrators', async () => {
    prisma.user.findUnique.mockResolvedValue({
      ...createUser(),

      roles: [
        {
          role: {
            code: IDENTITY_ROLE.SUPER_ADMIN,

            permissions: [],
          },
        },
      ],
    });

    await expect(
      service.authorize(userId, {
        permissions: {
          mode: AUTHORIZATION_MATCH_MODE.ALL,

          values: [IDENTITY_PERMISSION.ROLE_ASSIGN],
        },
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('observes permission revocation on the next request', async () => {
    const policy = {
      permissions: {
        mode: AUTHORIZATION_MATCH_MODE.ALL,

        values: [IDENTITY_PERMISSION.USER_READ],
      },
    };

    await expect(service.authorize(userId, policy)).resolves.toBeDefined();

    prisma.user.findUnique.mockResolvedValue({
      ...createUser(),

      roles: [],
    });

    await expect(service.authorize(userId, policy)).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    expect(prisma.user.findUnique).toHaveBeenCalledTimes(2);
  });

  it('fails closed during database failures', async () => {
    prisma.user.findUnique.mockRejectedValue(new Error('Database unavailable'));

    await expect(service.resolve(userId)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('does not expose internal database errors', async () => {
    prisma.user.findUnique.mockRejectedValue(
      new Error('Internal connection details'),
    );

    await expect(service.resolve(userId)).rejects.toThrow(
      'Authorization temporarily unavailable',
    );
  });
});
