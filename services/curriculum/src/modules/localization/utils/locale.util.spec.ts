import { describe, expect, it } from 'vitest';

import { normalizeLocale, resolveLocalizedName } from './locale.util.js';

describe('normalizeLocale', () => {
  it.each([
    ['en', 'en'],
    ['hi', 'hi'],
    ['HI-in', 'hi-IN'],
    ['en-us', 'en-US'],
    ['zh-hans-cn', 'zh-Hans-CN'],
    ['  hi  ', 'hi'],
    ['mr-IN', 'mr-IN'],
  ])('normalizes %s to %s', (input, expected) => {
    expect(normalizeLocale(input)).toBe(expected);
  });

  it.each(['', ' ', 'en_US', 'invalid locale', 'a', 'x'.repeat(36)])(
    'rejects invalid locale %s',
    (input) => {
      expect(() => normalizeLocale(input)).toThrow(RangeError);
    },
  );
});

describe('resolveLocalizedName', () => {
  const translations = [
    {
      locale: 'en',
      name: 'Mathematics',
    },
    {
      locale: 'hi',
      name: 'गणित',
    },
    {
      locale: 'mr',
      name: 'गणित विषय',
    },
    {
      locale: 'en-GB',
      name: 'Maths',
    },
  ];

  it('returns the exact locale', () => {
    expect(resolveLocalizedName('Default', translations, 'en-GB')).toBe('Maths');
  });

  it('falls back to the base language', () => {
    expect(resolveLocalizedName('Default', translations, 'hi-IN')).toBe('गणित');
  });

  it('supports additional Indian languages', () => {
    expect(resolveLocalizedName('Default', translations, 'mr-IN')).toBe('गणित विषय');
  });

  it('falls back to English', () => {
    expect(resolveLocalizedName('Default', translations, 'fr')).toBe('Mathematics');
  });

  it('returns the default name without translations', () => {
    expect(resolveLocalizedName('Default', [], 'hi')).toBe('Default');
  });

  it('ignores empty translated names', () => {
    expect(
      resolveLocalizedName(
        'Default',
        [
          {
            locale: 'hi',
            name: ' ',
          },
          {
            locale: 'en',
            name: 'Mathematics',
          },
        ],
        'hi',
      ),
    ).toBe('Mathematics');
  });
});
