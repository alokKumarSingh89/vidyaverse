import { describe, expect, it } from 'vitest';

import { getPublicMessages, isLocale, supportedLocales } from './public-messages';

describe('public localization', () => {
  it('supports English and Hindi', () => {
    expect(supportedLocales).toEqual(['en', 'hi']);
  });

  it('provides matching translation keys', () => {
    expect(Object.keys(getPublicMessages('en')).sort()).toEqual(
      Object.keys(getPublicMessages('hi')).sort(),
    );
  });

  it('provides non-empty translations', () => {
    for (const locale of supportedLocales) {
      for (const value of Object.values(getPublicMessages(locale))) {
        expect(value.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('rejects unsupported locales', () => {
    expect(isLocale('en')).toBe(true);
    expect(isLocale('hi')).toBe(true);
    expect(isLocale('fr')).toBe(false);
    expect(isLocale(undefined)).toBe(false);
  });
});
