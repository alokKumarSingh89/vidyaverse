import { describe, expect, it } from 'vitest';

import { IDENTITY_PERMISSION } from './permission.constants.js';

import { IDENTITY_PERMISSION_CATALOG } from './permission-catalog.constants.js';

import {
  PERMISSION_CATALOG,
  ROLE_CATALOG,
} from './authorization-catalog.constants.js';

import { IDENTITY_ROLE_CATALOG } from './role-catalog.constants.js';

const expectedPermissions = [
  'curriculum.read',
  'curriculum.create',
  'curriculum.update',
  'curriculum.clone',
  'curriculum.review.submit',
  'curriculum.approve',
  'curriculum.changes.request',
  'curriculum.draft.reopen',
  'curriculum.publish',
  'curriculum.archive',
  'curriculum.audit.read',
].sort();

describe('Curriculum permission catalog', () => {
  it('defines all curriculum permissions', () => {
    const permissions = Object.values(IDENTITY_PERMISSION)
      .filter((code) => code.startsWith('curriculum.'))
      .sort();

    expect(permissions).toEqual(expectedPermissions);
  });

  it('registers permissions in the identity permission catalog', () => {
    const permissions = IDENTITY_PERMISSION_CATALOG.map(
      (permission) => permission.code,
    )
      .filter((code) => code.startsWith('curriculum.'))
      .sort();

    expect(permissions).toEqual(expectedPermissions);
  });

  it('registers permissions in the authorization catalog', () => {
    const permissions = PERMISSION_CATALOG.map((permission) => permission.code)
      .filter((code) => code.startsWith('curriculum.'))
      .sort();

    expect(permissions).toEqual(expectedPermissions);
  });

  it('does not contain duplicate permission codes', () => {
    for (const catalog of [IDENTITY_PERMISSION_CATALOG, PERMISSION_CATALOG]) {
      const codes = catalog.map((permission) => permission.code);

      expect(new Set(codes).size).toBe(codes.length);
    }
  });

  it('grants all curriculum permissions only to super administrators', () => {
    for (const role of [...ROLE_CATALOG, ...IDENTITY_ROLE_CATALOG]) {
      const permissions: readonly string[] = role.permissions;

      const expected =
        role.code === 'SUPER_ADMIN'
          ? expectedPermissions
          : role.code === 'ADMIN'
            ? ['curriculum.read']
            : [];

      expect(
        permissions.filter((code) => code.startsWith('curriculum.')).sort(),
      ).toEqual(expected);
    }
  });
});
