import type { Locale } from '@/lib/i18n/public-messages';

export type LocalText = readonly [string, string];

export interface CatalogItem {
  id: string;
  title: LocalText;
  description: LocalText;
  pilot: boolean;
}

export interface PublicCatalog {
  levels: readonly CatalogItem[];
  subjects: readonly CatalogItem[];
}

export interface PublicCatalogProvider {
  getCatalog(): PublicCatalog;
}

export function localize(text: LocalText, locale: Locale): string {
  return text[locale === 'hi' ? 1 : 0];
}
