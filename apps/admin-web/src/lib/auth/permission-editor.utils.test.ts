import { describe, expect, it } from 'vitest';

import {
  getPermissionGroup,
  groupEditorPermissions,
  type PermissionFilter,
} from './permission-editor.utils';

const permissions = [
  {
    code: 'curriculum.read',
    name: 'Read curriculum',
    description: null,
  },
  {
    code: 'curriculum.create',
    name: 'Create curriculum',
    description: null,
  },
  {
    code: 'identity.user.read',
    name: 'Read users',
    description: null,
  },
  {
    code: 'identity.role.assign',
    name: 'Assign roles',
    description: null,
  },
];

function getCodes(filter: PermissionFilter = 'all', search = '') {
  return groupEditorPermissions({
    permissions,
    selected: ['curriculum.create', 'identity.user.read'],
    original: ['curriculum.read', 'identity.user.read'],
    search,
    filter,
  })
    .flatMap((group) => group.items)
    .map((item) => item.code)
    .sort();
}

describe('Permission editor utilities', () => {
  it('groups curriculum permissions', () => {
    expect(getPermissionGroup('curriculum.read')).toBe('curriculum');
  });

  it('groups identity user permissions', () => {
    expect(getPermissionGroup('identity.user.read')).toBe('identity.user');
  });

  it('groups identity role permissions', () => {
    expect(getPermissionGroup('identity.role.assign')).toBe('identity.role');
  });

  it('returns all permissions', () => {
    expect(getCodes()).toHaveLength(4);
  });

  it('filters assigned permissions', () => {
    expect(getCodes('assigned')).toEqual(['curriculum.create', 'identity.user.read']);
  });

  it('filters available permissions', () => {
    expect(getCodes('available')).toEqual(['curriculum.read', 'identity.role.assign']);
  });

  it('filters added and removed permissions', () => {
    expect(getCodes('changed')).toEqual(['curriculum.create', 'curriculum.read']);
  });

  it('supports case-insensitive search', () => {
    expect(getCodes('all', 'CREATE')).toEqual(['curriculum.create']);
  });

  it('searches permission codes', () => {
    expect(getCodes('all', 'identity.role')).toEqual(['identity.role.assign']);
  });

  it('combines search and filtering', () => {
    expect(getCodes('assigned', 'curriculum')).toEqual(['curriculum.create']);
  });

  it('returns an empty result for unmatched search', () => {
    expect(getCodes('all', 'unknown')).toEqual([]);
  });
});
