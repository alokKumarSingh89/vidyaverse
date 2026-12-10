'use client';

import { BookOpen, Shapes, Languages, Atom } from 'lucide-react';

import { Tabs } from '@/components/ui/tabs';
import { SectionHeading } from '@/components/ui/section-heading';

import { localize, type PublicCatalog, type CatalogItem } from '@/lib/public/catalog';
import type { Locale } from '@/lib/i18n/public-messages';

import { EducationLevels } from './education-levels';

const icons = {
  math: Shapes,
  english: BookOpen,
  hindi: Languages,
  science: Atom,
};

export function CatalogSection({
  catalog,
  locale,
}: Readonly<{
  catalog: PublicCatalog;
  locale: Locale;
}>) {
  const hi = locale === 'hi';

  function renderCard(item: CatalogItem) {
    const Icon = icons[item.id as keyof typeof icons] ?? BookOpen;

    return (
      <article className="vv-marketing-card h-full">
        <div className="mb-5 grid h-28 place-items-center rounded-2xl bg-primary-soft text-primary">
          <Icon size={42} strokeWidth={1.5} aria-hidden="true" />
        </div>

        <h3 className="text-lg font-bold text-heading">{localize(item.title, locale)}</h3>

        <p className="mt-2 text-sm text-muted">{localize(item.description, locale)}</p>

        <p className="mt-4 text-xs font-semibold text-secondary">
          {item.pilot
            ? hi
              ? 'प्रस्तावित पायलट'
              : 'Planned pilot'
            : hi
              ? 'भविष्य की योजना'
              : 'Future expansion'}
        </p>
      </article>
    );
  }

  return (
    <section
      id="explore"
      className="vv-marketing-container vv-marketing-section vv-catalog-section scroll-mt-28"
    >
      <EducationLevels levels={catalog.levels} locale={locale} />

      <div id="subjects" className="mt-12 scroll-mt-28">
        <SectionHeading title={hi ? 'विषय खोजें' : 'Find your next discovery'} />

        <div className="mt-6">
          <Tabs
            label={hi ? 'विषय' : 'Subjects'}
            items={catalog.subjects.map((item) => ({
              id: item.id,
              label: localize(item.title, locale),
              content: renderCard(item),
            }))}
          />
        </div>
      </div>
    </section>
  );
}
