import { describe, expect, it } from 'vitest';

import { RoleCode } from '../../../generated/prisma/enums.js';

import { IDENTITY_ROLE } from './role.constants.js';

import { IDENTITY_PERMISSION } from './permission.constants.js';

import { IDENTITY_PERMISSION_CATALOG } from './permission-catalog.constants.js';

import { IDENTITY_ROLE_CATALOG } from './role-catalog.constants.js';

describe('Identity role catalog', () => {
  const permissionCodes = new Set<string>(
    IDENTITY_PERMISSION_CATALOG.map((permission) => permission.code),
  );

  function findRole(code: RoleCode) {
    const role = IDENTITY_ROLE_CATALOG.find(
      (definition) => definition.code === code,
    );

    if (!role) {
      throw new Error(`Missing role: ${code}`);
    }

    return role;
  }

  it('contains every Prisma role', () => {
    expect(IDENTITY_ROLE_CATALOG.map((role) => role.code).sort()).toEqual(
      Object.values(RoleCode).sort(),
    );
  });

  it('keeps application role constants synchronized', () => {
    expect(Object.values(IDENTITY_ROLE).sort()).toEqual(
      Object.values(RoleCode).sort(),
    );
  });

  it('contains unique role codes', () => {
    expect(new Set(IDENTITY_ROLE_CATALOG.map((role) => role.code)).size).toBe(
      IDENTITY_ROLE_CATALOG.length,
    );
  });

  it('contains only registered permissions', () => {
    for (const role of IDENTITY_ROLE_CATALOG) {
      for (const permission of role.permissions) {
        expect(permissionCodes.has(permission)).toBe(true);
      }
    }
  });

  it('does not contain duplicate role grants', () => {
    for (const role of IDENTITY_ROLE_CATALOG) {
      expect(new Set<string>(role.permissions).size).toBe(
        role.permissions.length,
      );
    }
  });

  it('preserves student permissions', () => {
    expect(findRole(RoleCode.STUDENT).permissions).toEqual([
      IDENTITY_PERMISSION.PROFILE_READ_SELF,

      IDENTITY_PERMISSION.PROFILE_UPDATE_SELF,

      IDENTITY_PERMISSION.LEARNING_ACCESS,
    ]);
  });

  it('preserves parent permissions', () => {
    expect(findRole(RoleCode.PARENT).permissions).toEqual([
      IDENTITY_PERMISSION.PROFILE_READ_SELF,

      IDENTITY_PERMISSION.PROFILE_UPDATE_SELF,

      IDENTITY_PERMISSION.GUARDIAN_CHILDREN_READ,

      IDENTITY_PERMISSION.GUARDIAN_CHILDREN_MANAGE,
    ]);
  });

  it.each([RoleCode.ADMIN, RoleCode.SUPER_ADMIN])(
    'grants catalog and curriculum read permissions to %s',
    (code) => {
      expect(findRole(code).permissions).toEqual([
        IDENTITY_PERMISSION.CURRICULUM_READ,
        IDENTITY_PERMISSION.ROLE_READ,

        IDENTITY_PERMISSION.PERMISSION_READ,
      ]);
    },
  );

  it.each([
    RoleCode.CONTENT_MANAGER,

    RoleCode.CONTENT_REVIEWER,

    RoleCode.EXAM_MANAGER,

    RoleCode.SUPPORT_AGENT,
  ])('does not grant premature permissions to %s', (code) => {
    expect(findRole(code).permissions).toEqual([]);
  });

  it('does not seed sensitive administrative write permissions', () => {
    const sensitivePermissions = [
      IDENTITY_PERMISSION.USER_SUSPEND,

      IDENTITY_PERMISSION.USER_REACTIVATE,

      IDENTITY_PERMISSION.SESSION_REVOKE,

      IDENTITY_PERMISSION.ROLE_ASSIGN,

      IDENTITY_PERMISSION.ROLE_REVOKE,
    ];

    for (const role of IDENTITY_ROLE_CATALOG) {
      for (const permission of sensitivePermissions) {
        expect(role.permissions).not.toContain(permission);
      }
    }
  });

  it('does not grant implicit super administrator privileges', () => {
    expect(findRole(RoleCode.SUPER_ADMIN).permissions).not.toContain(
      IDENTITY_PERMISSION.ROLE_ASSIGN,
    );
  });
});
