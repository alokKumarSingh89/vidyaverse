export const DEFAULT_LOCALE = 'en';

export interface LocalizedName {
  readonly locale: string;
  readonly name: string;
}

export function normalizeLocale(locale: string): string {
  if (typeof locale !== 'string' || locale.length > 35) {
    throw new RangeError('Invalid locale');
  }

  const normalized = locale.trim();

  if (!normalized) {
    throw new RangeError('Invalid locale');
  }

  const locales = Intl.getCanonicalLocales(normalized);

  const result = locales[0];

  if (!result || result.length > 35) {
    throw new RangeError('Invalid locale');
  }

  return result;
}

export function resolveLocalizedName(
  defaultName: string,
  translations: readonly LocalizedName[],
  requestedLocale: string,
): string {
  const locale = normalizeLocale(requestedLocale);

  const language = new Intl.Locale(locale).language;

  const candidates = [...new Set([locale, language, DEFAULT_LOCALE])];

  for (const candidate of candidates) {
    const translation = translations.find((item) => item.locale === candidate);

    if (translation?.name.trim()) {
      return translation.name;
    }
  }

  return defaultName;
}
