import { BadRequestException, ForbiddenException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { RoleCode, UserStatus } from '../../../generated/prisma/enums.js';

import { buildAdminUserFilter } from './admin-user-filter.util.js';

import type { AdminUserListQuery } from '../types/user-administration.types.js';

describe('Admin user filter', () => {
  const defaultQuery: AdminUserListQuery = {
    limit: 20,

    offset: 0,
  };

  const superAdmin = [RoleCode.SUPER_ADMIN];

  it('supports unfiltered SUPER_ADMIN listing', () => {
    expect(buildAdminUserFilter(defaultQuery, superAdmin)).toEqual({
      AND: [{ childProfile: { is: null } }, { deletedAt: null }],
    });
  });

  it('always preserves ADMIN visibility restrictions', () => {
    const result = buildAdminUserFilter(
      {
        ...defaultQuery,

        role: RoleCode.SUPER_ADMIN,
      },

      [RoleCode.ADMIN],
      ['learning.access'],
    );

    expect(result.AND).toEqual([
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

      { deletedAt: null },
      {
        roles: {
          some: {
            role: {
              code: RoleCode.SUPER_ADMIN,
            },
          },
        },
      },
    ]);
  });

  it('filters by account status', () => {
    expect(
      buildAdminUserFilter(
        {
          ...defaultQuery,

          status: UserStatus.ACTIVE,
        },

        superAdmin,
      ).AND,
    ).toContainEqual({
      status: UserStatus.ACTIVE,
    });
  });

  it('filters by assigned role', () => {
    expect(
      buildAdminUserFilter(
        {
          ...defaultQuery,

          role: RoleCode.STUDENT,
        },

        superAdmin,
      ).AND,
    ).toContainEqual({
      roles: {
        some: {
          role: {
            code: RoleCode.STUDENT,
          },
        },
      },
    });
  });

  it('searches email and display name', () => {
    expect(
      buildAdminUserFilter(
        {
          ...defaultQuery,

          search: '  Alok  ',
        },

        superAdmin,
      ).AND,
    ).toContainEqual({
      OR: [
        {
          email: {
            contains: 'Alok',

            mode: 'insensitive',
          },
        },
        {
          displayName: {
            contains: 'Alok',

            mode: 'insensitive',
          },
        },
      ],
    });
  });

  it('escapes SQL LIKE wildcard characters', () => {
    expect(
      buildAdminUserFilter(
        {
          ...defaultQuery,

          search: 'a%b_c\\d',
        },

        superAdmin,
      ).AND,
    ).toContainEqual({
      OR: [
        {
          email: {
            contains: 'a\\%b\\_c\\\\d',

            mode: 'insensitive',
          },
        },
        {
          displayName: {
            contains: 'a\\%b\\_c\\\\d',

            mode: 'insensitive',
          },
        },
      ],
    });
  });

  it('normalizes Unicode search text', () => {
    expect(
      buildAdminUserFilter(
        {
          ...defaultQuery,

          search: 'Cafe\u0301',
        },

        superAdmin,
      ).AND,
    ).toContainEqual({
      OR: [
        {
          email: {
            contains: 'Café',

            mode: 'insensitive',
          },
        },
        {
          displayName: {
            contains: 'Café',

            mode: 'insensitive',
          },
        },
      ],
    });
  });

  it.each([
    '',
    ' ',
    'a',
    'a'.repeat(101),
    'test\u0000value',
    'test\nvalue',
    'test\uD800',
  ])('rejects invalid search %j', (search) => {
    expect(() =>
      buildAdminUserFilter(
        {
          ...defaultQuery,

          search,
        },

        superAdmin,
      ),
    ).toThrow(BadRequestException);
  });

  it.each([0, -1, 101, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects invalid limit %s',
    (limit) => {
      expect(() =>
        buildAdminUserFilter(
          {
            ...defaultQuery,

            limit,
          },

          superAdmin,
        ),
      ).toThrow(BadRequestException);
    },
  );

  it.each([-1, 10001, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects invalid offset %s',
    (offset) => {
      expect(() =>
        buildAdminUserFilter(
          {
            ...defaultQuery,

            offset,
          },

          superAdmin,
        ),
      ).toThrow(BadRequestException);
    },
  );

  it('rejects invalid account status', () => {
    expect(() =>
      buildAdminUserFilter(
        {
          ...defaultQuery,

          status: 'INVALID' as UserStatus,
        },

        superAdmin,
      ),
    ).toThrow(BadRequestException);
  });

  it('rejects invalid role', () => {
    expect(() =>
      buildAdminUserFilter(
        {
          ...defaultQuery,

          role: 'INVALID' as RoleCode,
        },

        superAdmin,
      ),
    ).toThrow(BadRequestException);
  });

  it('rejects non-administrative actors', () => {
    expect(() =>
      buildAdminUserFilter(
        defaultQuery,

        [RoleCode.STUDENT],
      ),
    ).toThrow(ForbiddenException);
  });
});
