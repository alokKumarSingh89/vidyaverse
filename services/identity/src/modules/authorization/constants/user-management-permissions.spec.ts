import { describe, expect, it } from 'vitest';

import { RoleCode } from '../../../generated/prisma/enums.js';

import { IDENTITY_PERMISSION } from './permission.constants.js';

import { IDENTITY_PERMISSION_CATALOG } from './permission-catalog.constants.js';

import { IDENTITY_ROLE_CATALOG } from './role-catalog.constants.js';

import { SUPER_ADMIN_DEFAULT_PERMISSIONS } from './super-admin-permissions.constants.js';

const permissions = [
  IDENTITY_PERMISSION.USER_CREATE,
  IDENTITY_PERMISSION.USER_UPDATE,
  IDENTITY_PERMISSION.USER_DELETE,
  IDENTITY_PERMISSION.USER_RESTORE,
  IDENTITY_PERMISSION.USER_DELETED_LIST,
];

describe('User management permission catalog', () => {
  it('defines independent permissions', () => {
    expect(new Set(permissions).size).toBe(5);
  });

  it.each(permissions)('registers %s exactly once', (code) => {
    expect(
      IDENTITY_PERMISSION_CATALOG.filter(
        (permission) => permission.code === code,
      ),
    ).toHaveLength(1);
  });

  it.each(permissions)('grants %s to Super Admin', (code) => {
    expect(SUPER_ADMIN_DEFAULT_PERMISSIONS).toContain(code);
  });

  it.each(permissions)('does not grant %s to Admin by default', (code) => {
    const admin = IDENTITY_ROLE_CATALOG.find(
      (role) => role.code === RoleCode.ADMIN,
    );

    expect(admin).toBeDefined();
    expect(admin?.permissions).not.toContain(code);
  });

  it('does not duplicate Super Admin default permissions', () => {
    expect(new Set(SUPER_ADMIN_DEFAULT_PERMISSIONS).size).toBe(
      SUPER_ADMIN_DEFAULT_PERMISSIONS.length,
    );
  });
});
