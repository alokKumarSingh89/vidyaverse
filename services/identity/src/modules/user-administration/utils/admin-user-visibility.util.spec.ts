import { ForbiddenException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { RoleCode } from '../../../generated/prisma/enums.js';

import { buildAdminUserVisibilityFilter } from './admin-user-visibility.util.js';

describe('Admin user visibility', () => {
  it('allows SUPER_ADMIN to see ordinary users only', () => {
    expect(buildAdminUserVisibilityFilter([RoleCode.SUPER_ADMIN])).toEqual({
      childProfile: {
        is: null,
      },
    });
  });

  it('prioritizes SUPER_ADMIN privileges', () => {
    expect(
      buildAdminUserVisibilityFilter([RoleCode.ADMIN, RoleCode.SUPER_ADMIN]),
    ).toEqual({
      childProfile: {
        is: null,
      },
    });
  });

  it('excludes privileged roles and permissions for ADMIN', () => {
    expect(
      buildAdminUserVisibilityFilter([RoleCode.ADMIN], ['learning.access']),
    ).toEqual({
      childProfile: {
        is: null,
      },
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
    });
  });

  it('normalizes duplicate permission codes', () => {
    expect(
      buildAdminUserVisibilityFilter(
        [RoleCode.ADMIN],
        ['learning.access', 'learning.access'],
      ),
    ).toEqual(
      buildAdminUserVisibilityFilter([RoleCode.ADMIN], ['learning.access']),
    );
  });

  it('normalizes permission ordering', () => {
    expect(
      buildAdminUserVisibilityFilter(
        [RoleCode.ADMIN],
        ['learning.access', 'identity.user.read'],
      ),
    ).toEqual(
      buildAdminUserVisibilityFilter(
        [RoleCode.ADMIN],
        ['identity.user.read', 'learning.access'],
      ),
    );
  });

  it('denies ADMIN when effective permissions are missing', () => {
    expect(() => buildAdminUserVisibilityFilter([RoleCode.ADMIN])).toThrow(
      ForbiddenException,
    );
  });

  it.each([
    RoleCode.STUDENT,
    RoleCode.PARENT,
    RoleCode.CONTENT_MANAGER,
    RoleCode.CONTENT_REVIEWER,
    RoleCode.EXAM_MANAGER,
    RoleCode.SUPPORT_AGENT,
    'UNKNOWN',
  ])('rejects non-administrative role %s', (role) => {
    expect(() =>
      buildAdminUserVisibilityFilter([role], ['identity.user.read']),
    ).toThrow(ForbiddenException);
  });

  it('rejects users without roles', () => {
    expect(() =>
      buildAdminUserVisibilityFilter([], ['identity.user.read']),
    ).toThrow(ForbiddenException);
  });
});
