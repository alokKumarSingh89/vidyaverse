import { describe, expect, it } from 'vitest';

import {
  isRoleCode,
  parsePermission,
  parsePermissionCatalog,
  parseRole,
  parseRoleCatalog,
} from './authorization-catalog.validation';

const id = '11111111-1111-4111-8111-111111111111';

const permission = {
  id,
  code: 'curriculum.create',
  name: 'Create curriculum',
  description: null,
};

const role = {
  id,
  code: 'ADMIN',
  name: 'Administrator',
  description: null,
  permissions: [permission],
};

describe('Authorization catalog validation', () => {
  it('parses registered permissions', () => {
    expect(parsePermission(permission)).toEqual(permission);
  });

  it('rejects invalid permission identifiers', () => {
    expect(
      parsePermission({
        ...permission,
        id: 'invalid',
      }),
    ).toBeNull();
  });

  it('rejects invalid permission codes', () => {
    expect(
      parsePermission({
        ...permission,
        code: 'INVALID PERMISSION',
      }),
    ).toBeNull();
  });

  it('parses roles with assigned permissions', () => {
    expect(parseRole(role)).toEqual(role);
  });

  it('accepts roles without assignments', () => {
    expect(
      parseRole({
        ...role,
        permissions: [],
      }),
    ).not.toBeNull();
  });

  it('rejects malformed nested permissions', () => {
    expect(
      parseRole({
        ...role,
        permissions: [{ code: 'invalid' }],
      }),
    ).toBeNull();
  });

  it('parses a role catalog', () => {
    expect(parseRoleCatalog({ items: [role] })).toEqual({ items: [role] });
  });

  it('parses a permission catalog', () => {
    expect(
      parsePermissionCatalog({
        items: [permission],
      }),
    ).toEqual({
      items: [permission],
    });
  });

  it('rejects malformed catalog envelopes', () => {
    expect(parseRoleCatalog([])).toBeNull();

    expect(parsePermissionCatalog({ items: null })).toBeNull();
  });

  it.each(['../ADMIN', 'admin', '', 'ADMIN/OTHER'])('rejects invalid role code %s', (code) => {
    expect(isRoleCode(code)).toBe(false);
  });
});
