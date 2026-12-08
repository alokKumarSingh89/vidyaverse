import { describe, expect, it } from 'vitest';

import {
  filterCatalog,
  groupPermissions,
  normalizeCatalogSearch,
} from './authorization-catalog.utils';

const permissions = [
  {
    id: '1',
    code: 'curriculum.create',
    name: 'Create curriculum',
    description: 'Author academic content',
  },
  {
    id: '2',
    code: 'identity.role.assign',
    name: 'Assign roles',
    description: null,
  },
  {
    id: '3',
    code: 'curriculum.read',
    name: 'Read curriculum',
    description: null,
  },
];

describe('Authorization catalog utilities', () => {
  it('normalizes search input', () => {
    expect(normalizeCatalogSearch('  curriculum  ')).toBe('curriculum');
  });

  it('rejects ambiguous search parameters', () => {
    expect(normalizeCatalogSearch(['admin', 'student'])).toBe('');
  });

  it('bounds search length', () => {
    expect(normalizeCatalogSearch('a'.repeat(200))).toHaveLength(100);
  });

  it('searches case-insensitively', () => {
    expect(filterCatalog(permissions, 'CURRICULUM')).toHaveLength(2);
  });

  it('searches descriptions', () => {
    expect(filterCatalog(permissions, 'academic')).toHaveLength(1);
  });

  it('returns all items for an empty search', () => {
    expect(filterCatalog(permissions, '')).toHaveLength(3);
  });

  it('groups permissions by domain', () => {
    const groups = groupPermissions(permissions);

    expect(groups.map((group) => group.code)).toEqual(['curriculum', 'identity.role']);

    expect(groups[0].items).toHaveLength(2);
  });

  it('does not mutate source permissions', () => {
    const original = [...permissions];

    groupPermissions(permissions);

    expect(permissions).toEqual(original);
  });
});
