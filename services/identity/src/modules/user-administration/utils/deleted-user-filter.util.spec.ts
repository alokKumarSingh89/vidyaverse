import { ForbiddenException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { RoleCode, UserStatus } from '../../../generated/prisma/enums.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

import { buildAdminUserFilter } from './admin-user-filter.util.js';

import { buildAdminUserVisibilityFilter } from './admin-user-visibility.util.js';

describe('Deleted user query isolation', () => {
  const query = {
    limit: 20,
    offset: 0,
  };

  const superAdmin = [RoleCode.SUPER_ADMIN];

  const admin = [RoleCode.ADMIN];

  it('excludes deleted accounts from ordinary queries', () => {
    expect(buildAdminUserFilter(query, superAdmin)).toEqual({
      AND: [{ childProfile: { is: null } }, { deletedAt: null }],
    });
  });

  it('selects only deleted accounts in deleted scope', () => {
    expect(buildAdminUserFilter(query, superAdmin, [], 'deleted')).toEqual({
      AND: [{ childProfile: { is: null } }, { deletedAt: { not: null } }],
    });
  });

  it('preserves administrative visibility restrictions', () => {
    const permissions = [IDENTITY_PERMISSION.USER_DELETED_LIST];

    const result = buildAdminUserFilter(query, admin, permissions, 'deleted');

    expect(result.AND).toEqual([
      buildAdminUserVisibilityFilter(admin, permissions),
      { deletedAt: { not: null } },
    ]);
  });

  it('rejects non-administrative actors', () => {
    expect(() =>
      buildAdminUserFilter(query, [RoleCode.STUDENT], [], 'deleted'),
    ).toThrow(ForbiddenException);
  });

  it('preserves role filtering', () => {
    const result = buildAdminUserFilter(
      { ...query, role: RoleCode.STUDENT },
      superAdmin,
      [],
      'deleted',
    );

    expect(result.AND).toContainEqual({
      roles: {
        some: {
          role: {
            code: RoleCode.STUDENT,
          },
        },
      },
    });
  });

  it('preserves account status filtering', () => {
    const result = buildAdminUserFilter(
      { ...query, status: UserStatus.DEACTIVATED },
      superAdmin,
      [],
      'deleted',
    );

    expect(result.AND).toContainEqual({
      status: UserStatus.DEACTIVATED,
    });
  });

  it('preserves email and display name search', () => {
    const result = buildAdminUserFilter(
      { ...query, search: 'student' },
      superAdmin,
      [],
      'deleted',
    );

    expect(result.AND).toContainEqual({
      OR: [
        {
          email: {
            contains: 'student',
            mode: 'insensitive',
          },
        },
        {
          displayName: {
            contains: 'student',
            mode: 'insensitive',
          },
        },
      ],
    });
  });
});
