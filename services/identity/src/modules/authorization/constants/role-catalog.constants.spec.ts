import {
  SUPER_ADMIN_DEFAULT_PERMISSIONS,
  SUPER_ADMIN_RECOVERY_PERMISSIONS,
} from './super-admin-permissions.constants.js';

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
      IDENTITY_PERMISSION.GUARDIAN_CHILDREN_CREATE,
      IDENTITY_PERMISSION.GUARDIAN_CHILDREN_UPDATE,
      IDENTITY_PERMISSION.GUARDIAN_CHILDREN_DELETE,
      IDENTITY_PERMISSION.GUARDIAN_CHILDREN_RESTORE,
      IDENTITY_PERMISSION.GUARDIAN_CHILDREN_DELETED_LIST,
      IDENTITY_PERMISSION.GUARDIAN_CONSENT_READ,
      IDENTITY_PERMISSION.GUARDIAN_CONSENT_DECLARE,
      IDENTITY_PERMISSION.GUARDIAN_CONSENT_WITHDRAW,
      IDENTITY_PERMISSION.GUARDIAN_AUDIT_READ,
    ]);
  });

  it('preserves ordinary administrator permissions', () => {
    expect(findRole(RoleCode.ADMIN).permissions).toEqual([
      IDENTITY_PERMISSION.CURRICULUM_READ,
      IDENTITY_PERMISSION.ROLE_READ,
      IDENTITY_PERMISSION.PERMISSION_READ,
    ]);
  });

  it('grants explicit default permissions to super administrators', () => {
    expect(findRole(RoleCode.SUPER_ADMIN).permissions).toEqual(
      SUPER_ADMIN_DEFAULT_PERMISSIONS,
    );
  });

  it.each([
    RoleCode.CONTENT_MANAGER,

    RoleCode.CONTENT_REVIEWER,

    RoleCode.EXAM_MANAGER,

    RoleCode.SUPPORT_AGENT,
  ])('does not grant premature permissions to %s', (code) => {
    expect(findRole(code).permissions).toEqual([]);
  });

  it('does not grant sensitive permissions to ordinary roles', () => {
    const sensitivePermissions = [
      IDENTITY_PERMISSION.USER_SUSPEND,
      IDENTITY_PERMISSION.USER_REACTIVATE,
      IDENTITY_PERMISSION.SESSION_REVOKE,
      IDENTITY_PERMISSION.ROLE_ASSIGN,
      IDENTITY_PERMISSION.ROLE_REVOKE,
    ];

    for (const role of IDENTITY_ROLE_CATALOG) {
      if (role.code === RoleCode.SUPER_ADMIN) {
        continue;
      }

      for (const permission of sensitivePermissions) {
        expect(role.permissions).not.toContain(permission);
      }
    }
  });

  it('retains protected super administrator recovery permissions', () => {
    const permissions = findRole(RoleCode.SUPER_ADMIN).permissions;

    for (const permission of SUPER_ADMIN_RECOVERY_PERMISSIONS) {
      expect(permissions).toContain(permission);
    }
  });

  it('grants explicitly approved administrative mutations and preserves unrelated restrictions', () => {
    const permissions = findRole(RoleCode.SUPER_ADMIN).permissions;

    expect(permissions).toContain(IDENTITY_PERMISSION.USER_SUSPEND);

    expect(permissions).toContain(IDENTITY_PERMISSION.SESSION_REVOKE);
  });
});
