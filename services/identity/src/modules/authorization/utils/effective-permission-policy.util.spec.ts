import { describe, expect, it } from 'vitest';

import { RoleCode } from '../../../generated/prisma/enums.js';

import {
  canDelegatePermissions,
  hasPermissionSubset,
} from './effective-permission-policy.util.js';

describe('Effective permission policy', () => {
  const admin = {
    roles: [RoleCode.ADMIN],
    permissions: ['identity.role.assign', 'curriculum.read'],
  };

  it('allows an exact permission subset', () => {
    expect(hasPermissionSubset(admin.permissions, ['curriculum.read'])).toBe(
      true,
    );
  });

  it('rejects permissions outside actor authority', () => {
    expect(hasPermissionSubset(admin.permissions, ['curriculum.publish'])).toBe(
      false,
    );
  });

  it('allows an empty permission collection', () => {
    expect(hasPermissionSubset([], [])).toBe(true);
  });

  it('does not treat permission prefixes as wildcards', () => {
    expect(hasPermissionSubset(['curriculum'], ['curriculum.publish'])).toBe(
      false,
    );
  });

  it('allows administrators to delegate a subset', () => {
    expect(canDelegatePermissions(admin, ['curriculum.read'])).toBe(true);
  });

  it('denies administrator privilege escalation', () => {
    expect(
      canDelegatePermissions(admin, ['curriculum.read', 'curriculum.publish']),
    ).toBe(false);
  });

  it('denies non-administrative actors', () => {
    expect(
      canDelegatePermissions(
        {
          roles: [RoleCode.CONTENT_MANAGER],
          permissions: ['curriculum.read'],
        },
        ['curriculum.read'],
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
        ['curriculum.publish'],
      ),
    ).toBe(true);
  });
});
