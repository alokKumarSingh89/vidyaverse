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
  GraduationCap,
  Layers3,
  MousePointer2,
  Sparkles,
} from 'lucide-react';

import { AnimatePresence, motion } from 'motion/react';
import { useSafeReducedMotion } from '@/hooks/use-safe-reduced-motion';

import {
  localize,
  type CatalogItem,
} from '@/lib/public/catalog';

import {
  getPublicMessages,
  type Locale,
} from '@/lib/i18n/public-messages';

import { EducationStageArtwork } from './education-stage-artwork';

type Filter = 'all' | 'early' | 'school' | 'higher';

type LocalText = readonly [string, string];

interface StageDetails {
  image: string;
  group: Exclude<Filter, 'all'>;
  number: string;
  theme: string;
  milestone: LocalText;
  description: LocalText;
  experiences: readonly LocalText[];
}

const stages: Record<string, StageDetails> = {
  early: {
    image: 'early-years',
    group: 'early',
    number: '01',
    theme: 'amber',
    milestone: ['First discoveries', 'पहली खोज'],
    description: [
      'Build curiosity through playful visual experiences, sounds, colours and shapes.',
      'रंगों, ध्वनियों और आकृतियों के माध्यम से जिज्ञासा विकसित करें।',
    ],
    experiences: [
      ['Letters and sounds', 'अक्षर और ध्वनियाँ'],
      ['Colours and shapes', 'रंग और आकृतियाँ'],
      ['Playful counting', 'खेल के साथ गिनती'],
    ],
  },
  primary: {
    image: 'primary-school',
    group: 'school',
    number: '02',
    theme: 'teal',
    milestone: ['Build foundations', 'मजबूत आधार'],
    description: [
      'Connect classroom concepts with everyday life through visual discovery and activities.',
      'दृश्य गतिविधियों से पढ़ाई को दैनिक जीवन से जोड़ें।',
    ],
    experiences: [
      ['Visual mathematics', 'दृश्य गणित'],
      ['Everyday science', 'दैनिक विज्ञान'],
      ['Language discovery', 'भाषा की खोज'],
    ],
  },
  middle: {
    image: 'middle-school',
    group: 'school',
    number: '03',
    theme: 'indigo',
    milestone: ['Explore and experiment', 'खोज और प्रयोग'],
    description: [
      'Understand mathematics and languages through interactive models, activities and guided practice.',
      'इंटरैक्टिव मॉडल और अभ्यास से गणित तथा भाषाओं को समझें।',
    ],
    experiences: [
      ['Interactive mathematics', 'इंटरैक्टिव गणित'],
      ['English learning', 'अंग्रेज़ी सीखना'],
      ['Hindi learning', 'हिंदी सीखना'],
    ],
  },
  secondary: {
    image: 'secondary-school',
    group: 'school',
    number: '04',
    theme: 'blue',
    milestone: ['Understand deeply', 'गहराई से समझें'],
    description: [
      'Explore complex concepts using visual explanations, experiments and problem-solving activities.',
      'दृश्य व्याख्याओं और प्रयोगों से जटिल अवधारणाएँ समझें।',
    ],
    experiences: [
      ['Scientific simulations', 'वैज्ञानिक सिमुलेशन'],
      ['Advanced geometry', 'उन्नत ज्यामिति'],
      ['Conceptual practice', 'अवधारणात्मक अभ्यास'],
    ],
  },
  'senior-secondary': {
    image: 'senior-secondary',
    group: 'school',
    number: '05',
    theme: 'violet',
    milestone: ['Specialise and apply', 'विशेषज्ञता और प्रयोग'],
    description: [
      'Explore advanced academic concepts through interactive scientific and mathematical models.',
      'इंटरैक्टिव वैज्ञानिक और गणितीय मॉडलों से उन्नत विषय समझें।',
    ],
    experiences: [
      ['Physics experiments', 'भौतिकी प्रयोग'],
      ['Molecular exploration', 'आणविक खोज'],
      ['Advanced mathematics', 'उन्नत गणित'],
    ],
  },
  degree: {
    image: 'undergraduate',
    group: 'higher',
    number: '06',
    theme: 'teal',
    milestone: ['Apply knowledge', 'ज्ञान का उपयोग'],
    description: [
      'Connect academic theory with practical applications, virtual laboratories and applied learning.',
      'आभासी प्रयोगशालाओं और व्यावहारिक शिक्षा से सिद्धांत समझें।',
    ],
    experiences: [
      ['Applied simulations', 'व्यावहारिक सिमुलेशन'],
      ['Virtual laboratories', 'आभासी प्रयोगशालाएँ'],
      ['Project-based learning', 'परियोजना आधारित शिक्षा'],
    ],
  },
  masters: {
    image: 'postgraduate',
    group: 'higher',
    number: '07',
    theme: 'violet',
    milestone: ['Advance and discover', 'उन्नति और खोज'],
    description: [
      'Explore specialised concepts, advanced models and research-oriented learning experiences.',
      'विशेष विषयों, उन्नत मॉडलों और शोध आधारित शिक्षा की खोज करें।',
    ],
    experiences: [
      ['Advanced visualisation', 'उन्नत दृश्यांकन'],
      ['Research concepts', 'शोध अवधारणाएँ'],
      ['Specialised simulations', 'विशेष सिमुलेशन'],
    ],
  },
};

const filters: readonly {
  id: Filter;
  label: LocalText;
}[] = [
  { id: 'all', label: ['All levels', 'सभी स्तर'] },
  { id: 'early', label: ['Early learning', 'प्रारंभिक शिक्षा'] },
  { id: 'school', label: ['School', 'विद्यालय'] },
  { id: 'higher', label: ['Higher education', 'उच्च शिक्षा'] },
];

export function EducationLevels({
  levels,
  locale,
}: Readonly<{
  levels: readonly CatalogItem[];
  locale: Locale;
}>) {
  const hi = locale === 'hi';
  const language = hi ? 1 : 0;
  const messages = getPublicMessages(locale);
  const reducedMotion = useSafeReducedMotion();

  const [filter, setFilter] = useState<Filter>('all');

  const [selectedId, setSelectedId] = useState(
    () => levels.find((item) => item.pilot)?.id ??
      levels[0]?.id ??
      '',
  );

  const filteredLevels = levels.filter(
    (item) =>
      filter === 'all' ||
      stages[item.id]?.group === filter,
  );

  const selected =
    filteredLevels.find((item) => item.id === selectedId) ??
    filteredLevels[0];

  const details = selected ? stages[selected.id] : undefined;

  const [viewportRef, api] = useEmblaCarousel({
    align: 'start',
    containScroll: 'trimSnaps',
    slidesToScroll: 1,
    loop: false,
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
  }, [api, filter]);

  return (
    <section
      id="education-levels"
      className="vv-pathways"
      aria-labelledby="education-levels-heading"
    >
      <motion.div
        className="vv-pathways-heading"
        initial={false}
        whileInView={
          reducedMotion
            ? undefined
            : { opacity: [0.8, 1], y: [10, 0] }
        }
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.45 }}
      >
        <p className="vv-pathways-eyebrow">
          <GraduationCap size={16} aria-hidden="true" />

          {hi
            ? 'हर स्तर पर नई खोज'
            : 'Every stage. Every discovery.'}
        </p>

        <h2 id="education-levels-heading">
          {hi
            ? 'जीवनभर सीखने की यात्रा।'
            : 'A lifetime of learning.'}
        </h2>

        <p className="vv-pathways-description">
          {hi
            ? 'पहली खोज से उच्च शिक्षा तक, हर स्तर पर समझने का एक नया तरीका।'
            : 'From your first discovery to advanced academic exploration, discover a more meaningful way to learn.'}
        </p>
      </motion.div>

      <div className="vv-pathways-toolbar">
        <div
          className="vv-pathways-filters"
          role="group"
          aria-label={
            hi ? 'शिक्षा स्तर फ़िल्टर' : 'Filter education levels'
          }
        >
          {filters.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={filter === item.id}
              onClick={() => setFilter(item.id)}
            >
              {item.label[language]}
            </button>
          ))}
        </div>

        <span className="vv-pathways-drag-hint">
          <MousePointer2 size={14} aria-hidden="true" />

          {hi ? 'खींचें और खोजें' : 'Drag to explore'}
        </span>
      </div>

      {filteredLevels.length === 0 ? (
        <div
          className="vv-pathways-empty"
          role="status"
        >
          <BookOpen size={28} aria-hidden="true" />
          <p>{messages.empty}</p>
        </div>
      ) : (
        <>
          <div
            className="vv-pathways-carousel"
            role="region"
            aria-label={hi ? 'शिक्षा स्तर' : 'Education levels'}
          >
            <div
              className="vv-pathways-viewport"
              ref={viewportRef}
              tabIndex={0}
              role="group"
              aria-label={
                hi ? 'शिक्षा की यात्रा' : 'Learning pathways'
              }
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
              <div className="vv-pathways-track">
                {filteredLevels.map((item) => {
                  const stage = stages[item.id];
                  const active = selected?.id === item.id;

                  return (
                    <div
                      key={item.id}
                      className="vv-pathways-slide"
                    >
                      <article
                        className={
                          'vv-pathways-card' +
                          (active ? ' is-selected' : '')
                        }
                        data-stage={item.id}
                        data-theme={stage?.theme ?? 'indigo'}
                      >
                        <div className="vv-pathways-media">
                          {stage ? (
                            <Image
                              src={
                                '/images/education-levels/' +
                                stage.image +
                                '.webp'
                              }
                              alt=""
                              width={1344}
                              height={756}
                              sizes="(max-width: 639px) 90vw, (max-width: 1023px) 45vw, 30vw"
                              className="vv-pathways-photo"
                              draggable={false}
                            />
                          ) : (
                            <EducationStageArtwork stage={item.id} />
                          )}

                          <div
                            className="vv-pathways-image-shade"
                            aria-hidden="true"
                          />

                          {stage && (
                            <span className="vv-pathways-number">
                              {stage.number}
                            </span>
                          )}

                          {item.pilot && (
                            <span className="vv-pathways-pilot-label">
                              <Sparkles size={12} aria-hidden="true" />

                              {hi
                                ? 'प्रस्तावित पायलट'
                                : 'Planned pilot'}
                            </span>
                          )}

                          {stage && (
                            <div className="vv-pathways-milestone">
                              {stage.milestone[language]}
                            </div>
                          )}
                        </div>

                        <div className="vv-pathways-card-body">
                          <h3>{localize(item.title, locale)}</h3>

                          <p className="vv-pathways-range">
                            {localize(item.description, locale)}
                          </p>

                          <div className="vv-pathways-card-footer">
                            <button
                              type="button"
                              aria-pressed={active}
                              aria-label={
                                (hi ? 'जानें: ' : 'Explore ') +
                                localize(item.title, locale)
                              }
                              onClick={() => setSelectedId(item.id)}
                            >
                              <span>
                                {active
                                  ? hi ? 'चयनित स्तर' : 'Selected pathway'
                                  : hi ? 'इस स्तर को जानें' : 'Explore pathway'}
                              </span>

                              <ArrowRight size={16} aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </article>
                    </div>
                  );
                })}
              </div>
            </div>

            {navigation.count > 1 && (
              <>
                <button
                  type="button"
                  className="vv-pathways-arrow is-previous"
                  aria-label={
                    hi ? 'पिछले शिक्षा स्तर' : 'Previous education levels'
                  }
                  disabled={!navigation.previous}
                  onClick={() =>
                    api?.scrollPrev(Boolean(reducedMotion))
                  }
                >
                  <ChevronLeft size={21} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  className="vv-pathways-arrow is-next"
                  aria-label={
                    hi ? 'अगले शिक्षा स्तर' : 'Next education levels'
                  }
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
            <div className="vv-pathways-pagination">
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
              className="vv-pathways-detail-shell"
              aria-live="polite"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={selected.id}
                  className="vv-pathways-detail"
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
                  <div className="vv-pathways-detail-icon">
                    <GraduationCap size={27} aria-hidden="true" />
                  </div>

                  <div className="vv-pathways-detail-copy">
                    <div className="vv-pathways-detail-status">
                      {selected.pilot ? (
                        <>
                          <Sparkles size={13} aria-hidden="true" />

                          {hi
                            ? 'प्रस्तावित CBSE/NCERT पायलट'
                            : 'Planned CBSE/NCERT pilot'}
                        </>
                      ) : (
                        <>
                          <Clock size={13} aria-hidden="true" />

                          {hi
                            ? 'भविष्य की योजना'
                            : 'Future expansion'}
                        </>
                      )}
                    </div>

                    <h3>
                      {localize(selected.title, locale)}
                    </h3>

                    <p>
                      {details?.description[language] ??
                        localize(selected.description, locale)}
                    </p>

                    {details && (
                      <div className="vv-pathways-experiences">
                        {details.experiences.map((experience) => (
                          <span key={experience[0]}>
                            <Layers3 size={12} aria-hidden="true" />
                            {experience[language]}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {selected.pilot ? (
                    <a
                      href="#subjects"
                      className="vv-pathways-detail-action"
                    >
                      {hi
                        ? 'प्रस्तावित विषय देखें'
                        : 'Explore planned subjects'}

                      <ArrowRight size={16} aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="vv-pathways-detail-future">
                      <Clock size={15} aria-hidden="true" />

                      {hi
                        ? 'विकास की योजना में'
                        : 'Planned experience'}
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
