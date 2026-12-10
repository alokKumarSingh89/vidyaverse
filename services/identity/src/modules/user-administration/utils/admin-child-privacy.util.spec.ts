import { ForbiddenException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { RoleCode, UserStatus } from '../../../generated/prisma/enums.js';

import { buildAdminUserFilter } from './admin-user-filter.util.js';

import { buildAdminUserVisibilityFilter } from './admin-user-visibility.util.js';

describe('Administrative child privacy', () => {
  const query = {
    limit: 20,
    offset: 0,
  };

  const permissions = [
    'identity.user.read',
    'identity.user.list',
    'identity.user.deleted.list',
    'guardian.children.read',
    'guardian.children.manage',
  ];

  describe('administrative visibility', () => {
    it.each([
      [RoleCode.SUPER_ADMIN],
      [RoleCode.ADMIN],
      [RoleCode.ADMIN, RoleCode.SUPER_ADMIN],
      [RoleCode.ADMIN, RoleCode.PARENT],
      [RoleCode.SUPER_ADMIN, RoleCode.PARENT],
    ])('protects child profiles for administrative roles %j', (...roles) => {
      expect(buildAdminUserVisibilityFilter(roles, permissions)).toMatchObject({
        childProfile: {
          is: null,
        },
      });
    });

    it('does not allow guardian permissions to bypass privacy', () => {
      expect(
        buildAdminUserVisibilityFilter(
          [RoleCode.SUPER_ADMIN, RoleCode.PARENT],
          permissions,
        ),
      ).toEqual({
        childProfile: {
          is: null,
        },
      });
    });

    it('does not grant ordinary administrative access to parents', () => {
      expect(() =>
        buildAdminUserVisibilityFilter([RoleCode.PARENT], permissions),
      ).toThrow(ForbiddenException);
    });

    it('preserves effective permission restrictions for ADMIN', () => {
      expect(
        buildAdminUserVisibilityFilter([RoleCode.ADMIN], permissions),
      ).toMatchObject({
        childProfile: {
          is: null,
        },
        roles: {
          none: {
            role: {
              OR: expect.any(Array),
            },
          },
        },
      });
    });
  });

  describe('ordinary and deleted user listing', () => {
    it.each(['ordinary', 'deleted'] as const)(
      'protects children in %s listings',
      (scope) => {
        const filter = buildAdminUserFilter(
          query,
          [RoleCode.SUPER_ADMIN],
          permissions,
          scope,
        );

        expect(filter).toEqual({
          AND: [
            {
              childProfile: {
                is: null,
              },
            },
            {
              deletedAt: scope === 'deleted' ? { not: null } : null,
            },
          ],
        });
      },
    );

    it.each(Object.values(UserStatus))(
      'preserves privacy when filtering status %s',
      (status) => {
        const filter = buildAdminUserFilter(
          {
            ...query,
            status,
          },
          [RoleCode.SUPER_ADMIN],
          permissions,
        );

        expect(filter.AND).toEqual(
          expect.arrayContaining([
            {
              childProfile: {
                is: null,
              },
            },
            { status },
          ]),
        );
      },
    );

    it('preserves privacy when searching by display name', () => {
      const filter = buildAdminUserFilter(
        {
          ...query,
          search: 'Child Profile',
        },
        [RoleCode.SUPER_ADMIN],
        permissions,
      );

      expect(filter.AND).toEqual(
        expect.arrayContaining([
          {
            childProfile: {
              is: null,
            },
          },
          {
            OR: expect.any(Array),
          },
        ]),
      );
    });

    it('preserves privacy when filtering by student role', () => {
      const filter = buildAdminUserFilter(
        {
          ...query,
          role: RoleCode.STUDENT,
        },
        [RoleCode.SUPER_ADMIN],
        permissions,
      );

      expect(filter.AND).toEqual(
        expect.arrayContaining([
          {
            childProfile: {
              is: null,
            },
          },
          {
            roles: {
              some: {
                role: {
                  code: RoleCode.STUDENT,
                },
              },
            },
          },
        ]),
      );
    });

    it('preserves privacy across pagination offsets', () => {
      const firstPage = buildAdminUserFilter(
        query,
        [RoleCode.SUPER_ADMIN],
        permissions,
      );

      const secondPage = buildAdminUserFilter(
        {
          ...query,
          offset: 20,
        },
        [RoleCode.SUPER_ADMIN],
        permissions,
      );

      expect(secondPage).toEqual(firstPage);
    });
  });
});
