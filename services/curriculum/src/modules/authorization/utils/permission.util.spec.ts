import { describe, expect, it } from 'vitest';

import { hasRequiredPermissions } from './permission.util.js';

describe('hasRequiredPermissions', () => {
  it('accepts an exact permission', () => {
    expect(hasRequiredPermissions(['curriculum:read'], ['curriculum:read'])).toBe(true);
  });

  it('accepts multiple required permissions', () => {
    expect(
      hasRequiredPermissions(
        ['curriculum:read', 'curriculum:update'],
        ['curriculum:read', 'curriculum:update'],
      ),
    ).toBe(true);
  });

  it('rejects missing permissions', () => {
    expect(hasRequiredPermissions(['curriculum:read'], ['curriculum:publish'])).toBe(false);
  });

  it('requires every permission', () => {
    expect(
      hasRequiredPermissions(['curriculum:read'], ['curriculum:read', 'curriculum:update']),
    ).toBe(false);
  });

  it('rejects empty granted permissions', () => {
    expect(hasRequiredPermissions([], ['curriculum:read'])).toBe(false);
  });

  it('rejects empty permission policies', () => {
    expect(hasRequiredPermissions(['curriculum:read'], [])).toBe(false);
  });

  it('rejects global wildcard permissions', () => {
    expect(hasRequiredPermissions(['*'], ['curriculum:publish'])).toBe(false);
  });

  it('rejects namespace wildcard permissions', () => {
    expect(hasRequiredPermissions(['curriculum:*'], ['curriculum:publish'])).toBe(false);
  });

  it('uses case-sensitive permission matching', () => {
    expect(hasRequiredPermissions(['CURRICULUM:READ'], ['curriculum:read'])).toBe(false);
  });

  it('does not accept partial permission matches', () => {
    expect(hasRequiredPermissions(['curriculum:publish-all'], ['curriculum:publish'])).toBe(false);
  });

  it('handles duplicate permissions', () => {
    expect(
      hasRequiredPermissions(['curriculum:read', 'curriculum:read'], ['curriculum:read']),
    ).toBe(true);
  });

  it('rejects empty permission names', () => {
    expect(hasRequiredPermissions([''], [''])).toBe(false);
  });
});
