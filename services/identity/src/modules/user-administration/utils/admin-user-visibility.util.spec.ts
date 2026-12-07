import { ForbiddenException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { RoleCode } from '../../../generated/prisma/enums.js';

import { buildAdminUserVisibilityFilter } from './admin-user-visibility.util.js';

describe('Admin user visibility', () => {
  it('allows SUPER_ADMIN to see all users', () => {
    expect(buildAdminUserVisibilityFilter([RoleCode.SUPER_ADMIN])).toEqual({});
  });

  it('excludes privileged accounts for ADMIN', () => {
    expect(buildAdminUserVisibilityFilter([RoleCode.ADMIN])).toEqual({
      roles: {
        none: {
          role: {
            code: {
              in: [RoleCode.ADMIN, RoleCode.SUPER_ADMIN],
            },
          },
        },
      },
    });
  });

  it('prioritizes SUPER_ADMIN privileges', () => {
    expect(
      buildAdminUserVisibilityFilter([RoleCode.ADMIN, RoleCode.SUPER_ADMIN]),
    ).toEqual({});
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
    expect(() => buildAdminUserVisibilityFilter([role])).toThrow(
      ForbiddenException,
    );
  });

  it('rejects users without roles', () => {
    expect(() => buildAdminUserVisibilityFilter([])).toThrow(
      ForbiddenException,
    );
  });
});
