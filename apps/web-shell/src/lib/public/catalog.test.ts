import { describe, expect, it } from 'vitest';

import { localize } from './catalog';
import { mockCatalogProvider } from './mock-catalog';

describe('public catalog provider', () => {
  it('covers seven educational levels in order', () => {
    const catalog = mockCatalogProvider.getCatalog();

    expect(catalog.levels.map((item) => item.id)).toEqual([
      'early',
      'primary',
      'middle',
      'secondary',
      'senior-secondary',
      'degree',
      'masters',
    ]);
  });

  it('limits the planned pilot to middle school', () => {
    const catalog = mockCatalogProvider.getCatalog();

    expect(catalog.levels.filter((item) => item.pilot).map((item) => item.id)).toEqual(['middle']);
  });

  it('distinguishes secondary and senior secondary classes', () => {
    const catalog = mockCatalogProvider.getCatalog();

    expect(catalog.levels.find((item) => item.id === 'secondary')?.description[0]).toBe(
      'Classes 9–10',
    );

    expect(catalog.levels.find((item) => item.id === 'senior-secondary')?.description[0]).toBe(
      'Classes 11–12',
    );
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
