import { describe, expect, it } from 'vitest';

import { IDENTITY_PERMISSION } from './permission.constants.js';

import { IDENTITY_PERMISSION_CATALOG } from './permission-catalog.constants.js';

import {
  SUPER_ADMIN_RECOVERY_PERMISSIONS,
  SUPER_ADMIN_CURRICULUM_PERMISSIONS,
  SUPER_ADMIN_DEFAULT_PERMISSIONS,
} from './super-admin-permissions.constants.js';

describe('Super administrator permission policy', () => {
  it('contains no duplicate permissions', () => {
    expect(
      new Set(SUPER_ADMIN_DEFAULT_PERMISSIONS).size,
    ).toBe(SUPER_ADMIN_DEFAULT_PERMISSIONS.length);
  });

  it('contains only registered permissions', () => {
    const registered = new Set<string>(
      IDENTITY_PERMISSION_CATALOG.map(
        (permission) => permission.code,
      ),
    );

    for (const permission of SUPER_ADMIN_DEFAULT_PERMISSIONS) {
      expect(registered.has(permission)).toBe(true);
    }
  });

  it('includes role assignment and revocation permissions', () => {
    expect(SUPER_ADMIN_RECOVERY_PERMISSIONS).toContain(
      IDENTITY_PERMISSION.ROLE_ASSIGN,
    );

    expect(SUPER_ADMIN_RECOVERY_PERMISSIONS).toContain(
      IDENTITY_PERMISSION.ROLE_REVOKE,
    );
  });

  it('includes curriculum creation and update permissions', () => {
    expect(SUPER_ADMIN_CURRICULUM_PERMISSIONS).toContain(
      IDENTITY_PERMISSION.CURRICULUM_CREATE,
    );

    expect(SUPER_ADMIN_CURRICULUM_PERMISSIONS).toContain(
      IDENTITY_PERMISSION.CURRICULUM_UPDATE,
    );
  });

  it('includes curriculum publication permissions', () => {
    expect(SUPER_ADMIN_CURRICULUM_PERMISSIONS).toContain(
      IDENTITY_PERMISSION.CURRICULUM_PUBLISH,
    );
  });

  it('keeps recovery and curriculum permissions separate', () => {
    const recovery = new Set<string>(
      SUPER_ADMIN_RECOVERY_PERMISSIONS,
    );

    for (const permission of SUPER_ADMIN_CURRICULUM_PERMISSIONS) {
      expect(recovery.has(permission)).toBe(false);
    }
  });
});
