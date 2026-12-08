import { describe, expect, it } from 'vitest';

import { RoleCode } from '../../../generated/prisma/enums.js';

import { createRolePermissionDigest } from './role-permission-digest.util.js';

describe('Role permission request digest', () => {
  const previous = ['curriculum.read'];

  const requested = ['curriculum.read', 'curriculum.create'];

  it('produces a SHA-256 hexadecimal digest', () => {
    expect(
      createRolePermissionDigest(RoleCode.ADMIN, previous, requested),
    ).toMatch(/^[a-f0-9]{64}$/);
  });

  it('is independent of permission ordering', () => {
    expect(
      createRolePermissionDigest(RoleCode.ADMIN, previous, requested),
    ).toBe(
      createRolePermissionDigest(
        RoleCode.ADMIN,
        previous,
        [...requested].reverse(),
      ),
    );
  });

  it('binds the target role', () => {
    expect(
      createRolePermissionDigest(RoleCode.ADMIN, previous, requested),
    ).not.toBe(
      createRolePermissionDigest(RoleCode.CONTENT_MANAGER, previous, requested),
    );
  });

  it('binds requested permissions', () => {
    expect(
      createRolePermissionDigest(RoleCode.ADMIN, previous, requested),
    ).not.toBe(
      createRolePermissionDigest(RoleCode.ADMIN, previous, [
        'curriculum.publish',
      ]),
    );
  });

  it('binds the original permission snapshot', () => {
    expect(
      createRolePermissionDigest(RoleCode.ADMIN, previous, requested),
    ).not.toBe(createRolePermissionDigest(RoleCode.ADMIN, [], requested));
  });

  it('rejects duplicate permissions', () => {
    expect(() =>
      createRolePermissionDigest(RoleCode.ADMIN, previous, [
        'curriculum.create',
        'curriculum.create',
      ]),
    ).toThrow();
  });

  it('supports revoking all permissions', () => {
    expect(createRolePermissionDigest(RoleCode.ADMIN, previous, [])).toMatch(
      /^[a-f0-9]{64}$/,
    );
  });
});
