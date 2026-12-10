'use client';

import {
  useCallback,
  useEffect,
  useState,
} from 'react';

import Image from 'next/image';

import useEmblaCarousel from 'embla-carousel-react';

import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Layers3,
  MousePointer2,
  Sparkles,
  X,
} from 'lucide-react';

import { AnimatePresence, motion } from 'motion/react';
import { useSafeReducedMotion } from '@/hooks/use-safe-reduced-motion';

import {
  localize,
  type CatalogItem,
} from '@/lib/public/catalog';

import type { Locale } from '@/lib/i18n/public-messages';

import {
  subjectExperiences,
  subjectFilters,
} from '@/lib/public/subject-experiences';

import { SubjectAnimation } from './subject-animation';

function SubjectCard({
  item,
  locale,
  selected,
  onSelect,
}: Readonly<{
  item: CatalogItem;
  locale: Locale;
  selected: boolean;
  onSelect: () => void;
}>) {
  const hi = locale === 'hi';
  const language = hi ? 1 : 0;
  const experience = subjectExperiences[item.id];

  const [preview, setPreview] = useState(false);

  return (
    <article
      className={
        'vv-discover-subject-card' +
        (selected ? ' is-selected' : '')
      }
      data-theme={experience?.theme ?? 'indigo'}
    >
      <div
        className={
          'vv-discover-subject-media' +
          (preview ? ' is-previewing' : '')
        }
      >
        {experience ? (
          <Image
            src={
              '/images/subjects/' +
              experience.image +
              '.webp'
            }
            alt=""
            width={1344}
            height={756}
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="vv-discover-subject-photo"
            draggable={false}
          />
        ) : (
          <div className="vv-discover-subject-placeholder">
            <BookOpen size={48} aria-hidden="true" />
          </div>
        )}

        <div
          className="vv-discover-subject-shade"
          aria-hidden="true"
        />

        <span
          className={
            'vv-discover-subject-status' +
            (item.pilot ? ' is-pilot' : '')
          }
        >
          {item.pilot ? (
            <Sparkles size={12} aria-hidden="true" />
          ) : (
            <Clock size={12} aria-hidden="true" />
          )}

          {item.pilot
            ? hi ? 'प्रस्तावित पायलट' : 'Planned pilot'
            : hi ? 'भविष्य की योजना' : 'Future expansion'}
        </span>

        <div className="vv-discover-subject-overlay">
          <SubjectAnimation subject={item.id} />
        </div>

        <div className="vv-discover-subject-media-footer">
          <span>
            {preview
              ? hi ? 'दृश्य पूर्वावलोकन' : 'Visual preview'
              : experience?.concept[language] ??
                localize(item.title, locale)}
          </span>

          <button
            type="button"
            className="vv-discover-subject-preview"
            aria-pressed={preview}
            aria-label={
              (preview
                ? hi ? 'चित्र दिखाएँ: ' : 'Show photograph: '
                : hi ? 'पूर्वावलोकन: ' : 'Preview ') +
              localize(item.title, locale)
            }
            onClick={() => setPreview((value) => !value)}
          >
            {preview ? (
              <X size={17} aria-hidden="true" />
            ) : (
              <Eye size={17} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <div className="vv-discover-subject-body">
        <h3>{localize(item.title, locale)}</h3>

        <p>{localize(item.description, locale)}</p>

        <div className="vv-discover-subject-card-footer">
          <button
            type="button"
            aria-pressed={selected}
            aria-label={
              (hi ? 'विषय जानें: ' : 'Explore ') +
              localize(item.title, locale)
            }
            onClick={onSelect}
          >
            <span>
              {selected
                ? hi ? 'चयनित विषय' : 'Selected subject'
                : hi ? 'विषय जानें' : 'Explore subject'}
            </span>

            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}

export function SubjectDiscovery({
  subjects,
  locale,
}: Readonly<{
  subjects: readonly CatalogItem[];
  locale: Locale;
}>) {
  const hi = locale === 'hi';
  const language = hi ? 1 : 0;
  const reducedMotion = useSafeReducedMotion();

  const [category, setCategory] = useState('all');

  const [selectedId, setSelectedId] = useState(
    () => subjects.find((item) => item.pilot)?.id ??
      subjects[0]?.id ??
      '',
  );

  const activeFilter = subjectFilters.find(
    (filter) => filter.id === category,
  );

  const visible =
    category === 'all'
      ? subjects
      : subjects.filter(
          (item) => activeFilter?.subjects.includes(item.id),
        );

  const selected =
    visible.find((item) => item.id === selectedId) ??
    visible[0];

  const experience = selected
    ? subjectExperiences[selected.id]
    : undefined;

  const [viewportRef, api] = useEmblaCarousel({
    align: 'start',
    containScroll: 'trimSnaps',
    loop: false,
    slidesToScroll: 1,
    duration: reducedMotion ? 0 : 25,
  });

  const [navigation, setNavigation] = useState({
    previous: false,
    next: false,
    selected: 0,
    count: 0,
  });

  const sync = useCallback(() => {
    if (!api) return;

    setNavigation({
      previous: api.canScrollPrev(),
      next: api.canScrollNext(),
      selected: api.selectedScrollSnap(),
      count: api.scrollSnapList().length,
    });
  }, [api]);

  useEffect(() => {
    if (!api) return;

    const frame = window.requestAnimationFrame(sync);

    api.on('select', sync);
    api.on('reInit', sync);

    return () => {
      window.cancelAnimationFrame(frame);
      api.off('select', sync);
      api.off('reInit', sync);
    };
  }, [api, sync]);

  useEffect(() => {
    if (!api) return;

    api.reInit();
    api.scrollTo(0, true);
  }, [api, category]);

  return (
    <section
      id="subjects"
      className="vv-discover-subjects"
      aria-labelledby="subject-discovery-heading"
    >
      <motion.div
        className="vv-discover-subject-heading"
        initial={false}
        whileInView={
          reducedMotion
            ? undefined
            : { opacity: [0.8, 1], y: [10, 0] }
        }
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.45 }}
      >
        <p className="vv-discover-subject-eyebrow">
          <BookOpen size={15} aria-hidden="true" />

          {hi
            ? 'जिज्ञासा से ज्ञान तक'
            : 'Curiosity meets knowledge'}
        </p>

        <h2 id="subject-discovery-heading">
          {hi
            ? 'अपनी अगली खोज चुनें।'
            : 'Find your next discovery.'}
        </h2>

        <p>
          {hi
            ? 'दृश्य अनुभवों और इंटरैक्टिव गतिविधियों के माध्यम से विषयों की खोज करें।'
            : 'Discover subjects through visual experiences, interactive models and meaningful exploration.'}
        </p>
      </motion.div>

      <div className="vv-discover-subject-toolbar">
        <div
          className="vv-discover-subject-filters"
          role="group"
          aria-label={hi ? 'विषय श्रेणियाँ' : 'Subject categories'}
        >
          {subjectFilters.map((filter) => (
            <button
              key={filter.id}
              type="button"
              aria-pressed={category === filter.id}
              onClick={() => setCategory(filter.id)}
            >
              {hi ? filter.hi : filter.en}
            </button>
          ))}
        </div>

        <span className="vv-discover-subject-drag">
          <MousePointer2 size={14} aria-hidden="true" />

          {hi ? 'खींचें और खोजें' : 'Drag to explore'}
        </span>
      </div>

      <p
        className="vv-discover-subject-count"
        role="status"
      >
        {visible.length} {hi ? 'विषय' : 'subjects'}
      </p>

      {visible.length === 0 ? (
        <div className="vv-discover-subject-empty">
          <BookOpen size={30} aria-hidden="true" />

          <p>
            {hi
              ? 'कोई विषय उपलब्ध नहीं है।'
              : 'No subjects available.'}
          </p>
        </div>
      ) : (
        <>
          <div className="vv-discover-subject-carousel">
            <div
              ref={viewportRef}
              className="vv-discover-subject-viewport"
              tabIndex={0}
              role="group"
              aria-label={hi ? 'विषय' : 'Subjects'}
              onKeyDown={(event) => {
                if (event.target !== event.currentTarget) return;

                if (event.key === 'ArrowLeft') {
                  event.preventDefault();
                  api?.scrollPrev(Boolean(reducedMotion));
                }

                if (event.key === 'ArrowRight') {
                  event.preventDefault();
                  api?.scrollNext(Boolean(reducedMotion));
                }
              }}
            >
              <div className="vv-discover-subject-track">
                {visible.map((item) => (
                  <div
                    key={item.id}
                    className="vv-discover-subject-slide"
                  >
                    <SubjectCard
                      item={item}
                      locale={locale}
                      selected={selected?.id === item.id}
                      onSelect={() => setSelectedId(item.id)}
                    />
                  </div>
                ))}
              </div>
            </div>

            {navigation.count > 1 && (
              <>
                <button
                  type="button"
                  className="vv-discover-subject-arrow is-previous"
                  aria-label={hi ? 'पिछले विषय' : 'Previous subjects'}
                  disabled={!navigation.previous}
                  onClick={() =>
                    api?.scrollPrev(Boolean(reducedMotion))
                  }
                >
                  <ChevronLeft size={21} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  className="vv-discover-subject-arrow is-next"
                  aria-label={hi ? 'अगले विषय' : 'Next subjects'}
                  disabled={!navigation.next}
                  onClick={() =>
                    api?.scrollNext(Boolean(reducedMotion))
                  }
                >
                  <ChevronRight size={21} aria-hidden="true" />
                </button>
              </>
            )}
          </div>

          {navigation.count > 1 && (
            <div className="vv-discover-subject-pagination">
              {Array.from(
                { length: navigation.count },
                (_, index) => (
                  <button
                    key={index}
                    type="button"
                    aria-label={
                      (hi ? 'पृष्ठ ' : 'Page ') + (index + 1)
                    }
                    aria-current={
                      navigation.selected === index
                        ? 'true'
                        : undefined
                    }
                    onClick={() =>
                      api?.scrollTo(
                        index,
                        Boolean(reducedMotion),
                      )
                    }
                  />
                ),
              )}
            </div>
          )}

          {selected && (
            <div
              className="vv-discover-subject-detail-shell"
              aria-live="polite"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={selected.id}
                  className="vv-discover-subject-detail"
                  initial={{
                    opacity: reducedMotion ? 1 : 0,
                    y: reducedMotion ? 0 : 6,
                  }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: reducedMotion ? 1 : 0 }}
                  transition={{
                    duration: reducedMotion ? 0 : 0.18,
                  }}
                >
                  <div className="vv-discover-subject-detail-icon">
                    <BookOpen size={25} aria-hidden="true" />
                  </div>

                  <div className="vv-discover-subject-detail-copy">
                    <p className="vv-discover-subject-detail-eyebrow">
                      {selected.pilot
                        ? hi
                          ? 'प्रस्तावित पायलट अनुभव'
                          : 'Planned pilot experiences'
                        : hi
                          ? 'भविष्य के अनुभव'
                          : 'Future learning experiences'}
                    </p>

                    <h3>
                      {localize(selected.title, locale)}
                    </h3>

                    <p>
                      {experience?.concept[language] ??
                        localize(selected.description, locale)}
                    </p>

                    {experience && (
                      <div className="vv-discover-subject-experiences">
                        {experience.experiences.map((item) => (
                          <span key={item[0]}>
                            <Layers3 size={13} aria-hidden="true" />

                            {item[language]}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {selected.id === 'math' ? (
                    <a
                      href="#how-it-works"
                      className="vv-discover-subject-action"
                    >
                      {hi
                        ? 'गणित डेमो देखें'
                        : 'Explore mathematics demos'}

                      <ArrowRight size={16} aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="vv-discover-subject-planned">
                      <Clock size={15} aria-hidden="true" />

                      {hi
                        ? 'विकास की योजना में'
                        : 'Planned experiences'}
                    </span>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          )}
        </>
      )}
    </section>
  );
}
