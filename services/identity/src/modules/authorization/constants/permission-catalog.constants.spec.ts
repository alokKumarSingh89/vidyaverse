import { describe, expect, it } from 'vitest';

import { IDENTITY_PERMISSION } from './permission.constants.js';

import { IDENTITY_PERMISSION_CATALOG } from './permission-catalog.constants.js';

describe('Identity permission catalog', () => {
  const codes = IDENTITY_PERMISSION_CATALOG.map(
    (permission) => permission.code,
  );

  it('contains every declared permission', () => {
    expect([...codes].sort()).toEqual(
      Object.values(IDENTITY_PERMISSION).sort(),
    );
  });

  it('contains unique permission codes', () => {
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('uses dot-separated permission codes', () => {
    for (const code of codes) {
      expect(code).toMatch(
        /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*(?:\.[a-z][a-z0-9]*(?:-[a-z0-9]+)*)+$/,
      );
    }
  });

  it('respects database permission code limits', () => {
    for (const code of codes) {
      expect(code.length).toBeLessThanOrEqual(150);
    }
  });

  it('contains valid permission names', () => {
    for (const permission of IDENTITY_PERMISSION_CATALOG) {
      expect(permission.name.trim().length).toBeGreaterThan(0);

      expect(permission.name.length).toBeLessThanOrEqual(100);
    }
  });

  it('preserves all original permission codes', () => {
    expect(codes).toEqual(
      expect.arrayContaining([
        'profile.read.self',

        'profile.update.self',

        'learning.access',

        'guardian.children.read',

        'guardian.children.manage',
      ]),
    );
  });

  it('does not contain wildcard permissions', () => {
    for (const code of codes) {
      expect(code).not.toContain('*');
    }
  });
});
