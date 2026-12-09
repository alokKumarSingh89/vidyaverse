import { describe, expect, it } from 'vitest';

import { RoleCode } from '../../../generated/prisma/enums.js';

import { IDENTITY_PERMISSION } from '../constants/permission.constants.js';

import {
  canDelegatePermissions,
  canManagePermissionBoundary,
  getAdministrativePermissions,
  getManageablePermissionCodes,
  hasPermissionSubset,
  PERSONAL_CAPABILITY_PERMISSIONS,
} from './effective-permission-policy.util.js';

const P = IDENTITY_PERMISSION;

describe('Effective permission policy', () => {
  const admin = {
    roles: [RoleCode.ADMIN],
    permissions: [P.ROLE_ASSIGN, P.CURRICULUM_READ],
  };

  it('allows an exact permission subset', () => {
    expect(hasPermissionSubset(admin.permissions, [P.CURRICULUM_READ])).toBe(
      true,
    );
  });

  it('rejects permissions outside actor authority', () => {
    expect(hasPermissionSubset(admin.permissions, [P.CURRICULUM_PUBLISH])).toBe(
      false,
    );
  });

  it('allows an empty permission collection', () => {
    expect(hasPermissionSubset([], [])).toBe(true);
  });

  it('does not treat permission prefixes as wildcards', () => {
    expect(hasPermissionSubset(['curriculum'], [P.CURRICULUM_PUBLISH])).toBe(
      false,
    );
  });

  it('allows administrators to delegate a subset', () => {
    expect(canDelegatePermissions(admin, [P.CURRICULUM_READ])).toBe(true);
  });

  it('denies administrator privilege escalation', () => {
    expect(
      canDelegatePermissions(admin, [P.CURRICULUM_READ, P.CURRICULUM_PUBLISH]),
    ).toBe(false);
  });

  it('denies non-administrative actors', () => {
    expect(
      canDelegatePermissions(
        {
          roles: [RoleCode.CONTENT_MANAGER],
          permissions: [P.CURRICULUM_READ],
        },
        [P.CURRICULUM_READ],
      ),
    ).toBe(false);
  });

  it('preserves super administrator delegation authority', () => {
    expect(
      canDelegatePermissions(
        {
          roles: [RoleCode.SUPER_ADMIN],
          permissions: [],
        },
        [P.CURRICULUM_PUBLISH],
      ),
    ).toBe(true);
  });

  it('preserves strict delegation for personal permissions', () => {
    expect(canDelegatePermissions(admin, [P.LEARNING_ACCESS])).toBe(false);
  });
});

describe('Administrative permission boundary', () => {
  const admin = {
    roles: [RoleCode.ADMIN],
    permissions: [P.ROLE_ASSIGN, P.ROLE_REVOKE, P.CURRICULUM_READ],
  };

  it('allows management of ordinary student capabilities', () => {
    expect(
      canManagePermissionBoundary(admin, [
        P.PROFILE_READ_SELF,
        P.PROFILE_UPDATE_SELF,
        P.LEARNING_ACCESS,
      ]),
    ).toBe(true);
  });

  it('allows management of ordinary parent capabilities', () => {
    expect(
      canManagePermissionBoundary(admin, [
        P.PROFILE_READ_SELF,
        P.PROFILE_UPDATE_SELF,
        P.GUARDIAN_CHILDREN_READ,
        P.GUARDIAN_CHILDREN_MANAGE,
      ]),
    ).toBe(true);
  });

  it('allows an empty target permission collection', () => {
    expect(canManagePermissionBoundary(admin, [])).toBe(true);
  });

  it('allows administrative permissions within actor authority', () => {
    expect(canManagePermissionBoundary(admin, [P.CURRICULUM_READ])).toBe(true);
  });

  it('rejects higher administrative privileges', () => {
    expect(canManagePermissionBoundary(admin, [P.CURRICULUM_PUBLISH])).toBe(
      false,
    );
  });

  it('does not allow personal permissions to hide privileged capabilities', () => {
    expect(
      canManagePermissionBoundary(admin, [
        P.LEARNING_ACCESS,
        P.PROFILE_READ_SELF,
        P.CURRICULUM_PUBLISH,
      ]),
    ).toBe(false);
  });

  it('protects future unknown permissions by default', () => {
    expect(canManagePermissionBoundary(admin, ['future.service.manage'])).toBe(
      false,
    );
  });

  it('does not interpret permission prefixes as wildcards', () => {
    expect(
      canManagePermissionBoundary(
        {
          roles: [RoleCode.ADMIN],
          permissions: ['curriculum.*'],
        },
        [P.CURRICULUM_PUBLISH],
      ),
    ).toBe(false);
  });

  it('denies non-administrative actors even for personal capabilities', () => {
    expect(
      canManagePermissionBoundary(
        {
          roles: [RoleCode.STUDENT],
          permissions: [P.LEARNING_ACCESS],
        },
        [P.LEARNING_ACCESS],
      ),
    ).toBe(false);
  });

  it('preserves super administrator authority', () => {
    expect(
      canManagePermissionBoundary(
        {
          roles: [RoleCode.SUPER_ADMIN],
          permissions: [],
        },
        [P.CURRICULUM_PUBLISH],
      ),
    ).toBe(true);
  });

  it('extracts only administrative permissions', () => {
    expect(
      getAdministrativePermissions([
        ...PERSONAL_CAPABILITY_PERMISSIONS,
        P.CURRICULUM_PUBLISH,
        P.CURRICULUM_PUBLISH,
      ]),
    ).toEqual([P.CURRICULUM_PUBLISH]);
  });

  it('includes personal capabilities in database visibility boundaries', () => {
    const result = getManageablePermissionCodes(admin.permissions);

    expect(result).toEqual(
      expect.arrayContaining([
        ...PERSONAL_CAPABILITY_PERMISSIONS,
        ...admin.permissions,
      ]),
    );

    expect(result).not.toContain(P.CURRICULUM_PUBLISH);
  });

  it('deduplicates and sorts manageable permission codes', () => {
    const result = getManageablePermissionCodes([
      P.LEARNING_ACCESS,
      P.CURRICULUM_READ,
      P.CURRICULUM_READ,
    ]);

    expect(result).toEqual([...new Set(result)].sort());
  });

  it('does not modify the actor permission collection', () => {
    const permissions = Object.freeze([P.ROLE_ASSIGN]);

    getManageablePermissionCodes(permissions);

    expect(permissions).toEqual([P.ROLE_ASSIGN]);
  });
});
