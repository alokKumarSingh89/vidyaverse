import { describe, expect, it } from 'vitest';

import { canAccessAdmin, hasPermission } from './permissions';

describe('administration permissions', () => {
  it('allows exact curriculum read permission', () => {
    expect(canAccessAdmin(['curriculum.read'])).toBe(true);
  });

  it.each([
    { permissions: [] },
    { permissions: ['*'] },
    { permissions: ['curriculum.*'] },
    { permissions: ['curriculum:read'] },
    { permissions: ['CURRICULUM.READ'] },
    { permissions: ['curriculum.update'] },
    { permissions: ['identity.user.read'] },
  ])('rejects unauthorized permissions %#', ({ permissions }) => {
    expect(canAccessAdmin(permissions)).toBe(false);
  });

  it('rejects an empty required permission', () => {
    expect(hasPermission([''], '')).toBe(false);
  });

  it('uses exact permission matching', () => {
    expect(hasPermission(['curriculum.read'], 'curriculum.update')).toBe(false);
  });
});
