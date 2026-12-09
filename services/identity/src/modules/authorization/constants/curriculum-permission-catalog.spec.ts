import { describe, expect, it } from 'vitest';

import { IDENTITY_PERMISSION } from './permission.constants.js';

import { IDENTITY_PERMISSION_CATALOG } from './permission-catalog.constants.js';

import {
  PERMISSION_CATALOG,
  ROLE_CATALOG,
} from './authorization-catalog.constants.js';

import { IDENTITY_ROLE_CATALOG } from './role-catalog.constants.js';

const expectedPermissions = [
  'curriculum.academic-authority.create',
  'curriculum.academic-authority.delete',
  'curriculum.academic-authority.read',
  'curriculum.academic-authority.update',
  'curriculum.academic-level.create',
  'curriculum.academic-level.delete',
  'curriculum.academic-level.read',
  'curriculum.academic-level.update',
  'curriculum.academic-program.create',
  'curriculum.academic-program.delete',
  'curriculum.academic-program.read',
  'curriculum.academic-program.update',
  'curriculum.academic-specialization.create',
  'curriculum.academic-specialization.delete',
  'curriculum.academic-specialization.read',
  'curriculum.academic-specialization.update',
  'curriculum.academic-term.create',
  'curriculum.academic-term.delete',
  'curriculum.academic-term.read',
  'curriculum.academic-term.update',
  'curriculum.approve',
  'curriculum.archive',
  'curriculum.audit.read',
  'curriculum.changes.request',
  'curriculum.clone',
  'curriculum.create',
  'curriculum.delete',
  'curriculum.draft.reopen',
  'curriculum.education-stage.create',
  'curriculum.education-stage.delete',
  'curriculum.education-stage.read',
  'curriculum.education-stage.update',
  'curriculum.education-system.create',
  'curriculum.education-system.delete',
  'curriculum.education-system.read',
  'curriculum.education-system.update',
  'curriculum.program-course.create',
  'curriculum.program-course.delete',
  'curriculum.program-course.read',
  'curriculum.program-course.update',
  'curriculum.publish',
  'curriculum.read',
  'curriculum.review.submit',
  'curriculum.subject.create',
  'curriculum.subject.delete',
  'curriculum.subject.read',
  'curriculum.subject.update',
  'curriculum.update',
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
