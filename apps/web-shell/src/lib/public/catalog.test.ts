import { describe, expect, it } from 'vitest';

import { localize } from './catalog';
import { mockCatalogProvider } from './mock-catalog';

describe('public catalog provider', () => {
  it('covers six educational levels', () => {
    const catalog = mockCatalogProvider.getCatalog();

    expect(catalog.levels).toHaveLength(6);

    expect(catalog.levels.map((item) => item.id)).toContain('masters');
  });

  it('limits the planned pilot to the agreed subjects', () => {
    const catalog = mockCatalogProvider.getCatalog();

    const subjects = catalog.subjects.filter((item) => item.pilot).map((item) => item.id);

    expect(subjects).toEqual(['math', 'english', 'hindi']);
  });

  it('provides deterministic bilingual content', () => {
    const first = mockCatalogProvider.getCatalog();
    const second = mockCatalogProvider.getCatalog();

    expect(first).toEqual(second);

    expect(localize(['Mathematics', 'गणित'], 'en')).toBe('Mathematics');

    expect(localize(['Mathematics', 'गणित'], 'hi')).toBe('गणित');
  });
});
