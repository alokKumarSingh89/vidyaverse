import { describe, expect, it } from 'vitest';

import { ADMIN_PERMISSION, hasPermission } from './permissions';

describe('user administration permissions', () => {
  it('allows user listing with the exact permission', () => {
    expect(hasPermission(['identity.user.list'], ADMIN_PERMISSION.USER_LIST)).toBe(true);
  });

  it('does not imply details access from listing access', () => {
    expect(hasPermission(['identity.user.list'], ADMIN_PERMISSION.USER_READ)).toBe(false);
  });

  it('does not imply user administration from curriculum access', () => {
    expect(hasPermission(['curriculum.read'], ADMIN_PERMISSION.USER_LIST)).toBe(false);
  });

  it('does not imply role assignment from role read access', () => {
    expect(hasPermission(['identity.role.read'], ADMIN_PERMISSION.ROLE_ASSIGN)).toBe(false);
  });

  it('rejects wildcard permissions', () => {
    expect(hasPermission(['identity.*'], ADMIN_PERMISSION.USER_LIST)).toBe(false);
  });
});
