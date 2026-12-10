'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Carousel } from '@/components/ui/carousel';
import { SectionHeading } from '@/components/ui/section-heading';
import { localize, type CatalogItem } from '@/lib/public/catalog';
import type { Locale } from '@/lib/i18n/public-messages';

const filters = [
  { id: 'all', en: 'All subjects', hi: 'सभी विषय', subjects: [] },
  { id: 'math', en: 'Mathematics', hi: 'गणित', subjects: ['math'] },
  { id: 'languages', en: 'Languages', hi: 'भाषाएँ', subjects: ['english', 'hindi'] },
  {
    id: 'science',
    en: 'Science',
    hi: 'विज्ञान',
    subjects: ['physics', 'chemistry', 'biology', 'science'],
  },
  { id: 'social', en: 'Social Studies', hi: 'सामाजिक अध्ययन', subjects: ['geography', 'history'] },
  {
    id: 'technology',
    en: 'Technology & Engineering',
    hi: 'प्रौद्योगिकी और अभियांत्रिकी',
    subjects: ['computer-science', 'engineering'],
  },
  {
    id: 'business',
    en: 'Business & Economics',
    hi: 'व्यवसाय और अर्थशास्त्र',
    subjects: ['business-economics'],
  },
];
const photos: Record<string, string> = {
  math: 'mathematics',
  english: 'english',
  hindi: 'hindi',
  physics: 'physics',
  chemistry: 'chemistry',
  biology: 'biology',
  geography: 'geography',
  history: 'history',
  'computer-science': 'computer-science',
  engineering: 'engineering',
  'business-economics': 'business-economics',
};

export function SubjectDiscovery({
  subjects,
  locale,
}: Readonly<{ subjects: readonly CatalogItem[]; locale: Locale }>) {
  const [selected, setSelected] = useState('all');
  const hi = locale === 'hi';
  const active = filters.find((filter) => filter.id === selected);
  const visible =
    selected === 'all' ? subjects : subjects.filter((item) => active?.subjects.includes(item.id));
  return (
    <div id="subjects" className="vv-subject-discovery scroll-mt-28">
      <SectionHeading title={hi ? 'विषय खोजें' : 'Find your next discovery'} />
      <div
        className="vv-subject-filters"
        role="group"
        aria-label={hi ? 'विषय श्रेणियाँ' : 'Subject categories'}
      >
        {filters.map((filter) => (
          <button
            key={filter.id}
            type="button"
            aria-pressed={selected === filter.id}
            onClick={() => setSelected(filter.id)}
          >
            {hi ? filter.hi : filter.en}
          </button>
        ))}
      </div>
      <div className="vv-subject-carousel">
        <Carousel
          key={selected}
          label={hi ? 'विषय' : 'Subjects'}
          previousLabel={hi ? 'पिछले विषय' : 'Previous subjects'}
          nextLabel={hi ? 'अगले विषय' : 'Next subjects'}
          emptyMessage={hi ? 'कोई विषय उपलब्ध नहीं है।' : 'No subjects available.'}
          items={visible.map((item) => ({
            id: item.id,
            content: (
              <article className="vv-subject-card">
                {photos[item.id] && (
                  <Image
                    className="vv-subject-photo"
                    src={`/images/subjects/${photos[item.id]}.webp`}
                    alt=""
                    width={1344}
                    height={756}
                    sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                  />
                )}
                <div className="vv-subject-body">
                  <h3>{localize(item.title, locale)}</h3>
                  <p className={item.pilot ? 'vv-subject-pilot' : 'vv-subject-future'}>
                    {item.pilot
                      ? hi
                        ? 'प्रस्तावित पायलट'
                        : 'Planned pilot'
                      : hi
                        ? 'भविष्य की योजना'
                        : 'Future expansion'}
                  </p>
                </div>
              </article>
            ),
          }))}
        />
      </div>
    </div>
  );
}
