'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import Image from 'next/image';

import useEmblaCarousel from 'embla-carousel-react';

import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  FlaskConical,
  MousePointer2,
  Pause,
  Play,
  PlayCircle,
  Sparkles,
} from 'lucide-react';

import { motion, useInView } from 'motion/react';
import { useSafeReducedMotion } from '@/hooks/use-safe-reduced-motion';

import { LaboratoryAnimation, type LaboratoryKind } from './laboratory-animation';

import type { HeroDemo } from './product-hero';

import type { Locale } from '@/lib/i18n/public-messages';

type LocalText = readonly [string, string];

interface Laboratory {
  id: LaboratoryKind;
  image: string;
  category: LocalText;
  title: LocalText;
  description: LocalText;
  interaction: LocalText;
  demo: HeroDemo | null;
  destination?: string;
}

const laboratories: readonly Laboratory[] = [
  {
    id: 'geometry',
    image: '/images/experiences/geometry-laboratory.webp',
    category: ['Mathematics · 2D', 'गणित · 2D'],
    title: ['Geometry laboratory', 'ज्यामिति प्रयोगशाला'],
    description: [
      'Change dimensions and discover mathematical relationships.',
      'आयाम बदलें और गणितीय संबंध समझें।',
    ],
    interaction: ['Experiment with dimensions', 'आयामों के साथ प्रयोग करें'],
    demo: 1,
  },
  {
    id: 'cube',
    image: '/images/experiences/3d-shapes.webp',
    category: ['Mathematics · 3D', 'गणित · 3D'],
    title: ['3D shapes', 'त्रिआयामी आकृतियाँ'],
    description: [
      'Rotate objects and inspect faces, edges and vertices.',
      'वस्तुओं को घुमाएँ और उनके फलक, किनारे तथा शीर्ष देखें।',
    ],
    interaction: ['Rotate and inspect', 'घुमाएँ और निरीक्षण करें'],
    demo: 0,
  },
  {
    id: 'space',
    image: '/images/experiences/solar-system.webp',
    category: ['Science · Astronomy', 'विज्ञान · खगोल विज्ञान'],
    title: ['Solar system', 'सौर मंडल'],
    description: [
      'Discover planets, orbital motion and our solar system.',
      'ग्रहों, कक्षाओं और सौर मंडल की खोज करें।',
    ],
    interaction: ['Explore planetary motion', 'ग्रहों की गति समझें'],
    demo: null,
    destination: '#exploration-studio',
  },
  {
    id: 'anatomy',
    image: '/images/experiences/human-body.webp',
    category: ['Science · Biology', 'विज्ञान · जीव विज्ञान'],
    title: ['Human anatomy', 'मानव शरीर'],
    description: [
      'Discover organs and understand how the human body works.',
      'अंगों और मानव शरीर की कार्यप्रणाली को समझें।',
    ],
    interaction: ['Planned anatomical exploration', 'शरीर रचना की प्रस्तावित खोज'],
    demo: null,
  },
];

interface LaboratoryCardProps {
  laboratory: Laboratory;
  locale: Locale;
  onLaunchDemo: (demo: HeroDemo) => void;
}

function LaboratoryCard({ laboratory: lab, locale, onLaunchDemo }: Readonly<LaboratoryCardProps>) {
  const hi = locale === 'hi';
  const index = hi ? 1 : 0;

  const [preview, setPreview] = useState(false);

  const available = lab.demo !== null || Boolean(lab.destination);

  return (
    <article className="vv-discovery-lab-card">
      <div
        className={
          'vv-discovery-lab-media vv-discovery-lab-' + lab.id + (preview ? ' is-previewing' : '')
        }
      >
        <Image
          src={lab.image}
          alt={lab.title[index]}
          width={1344}
          height={756}
          sizes="(max-width: 639px) 90vw, (max-width: 1023px) 45vw, 30vw"
          className="vv-discovery-lab-image"
          draggable={false}
        />

        <div className="vv-discovery-lab-shade" aria-hidden="true" />

        <span className="vv-discovery-lab-category">{lab.category[index]}</span>

        <div className="vv-discovery-lab-overlay" aria-hidden="true">
          <LaboratoryAnimation kind={lab.id} />
        </div>

        <div className="vv-discovery-lab-media-footer">
          <span>
            {preview ? (hi ? 'दृश्य पूर्वावलोकन' : 'Visual preview') : lab.interaction[index]}
          </span>

          <button
            type="button"
            aria-pressed={preview}
            aria-label={
              preview
                ? hi
                  ? 'चित्र दिखाएँ'
                  : 'Show photograph'
                : hi
                  ? 'दृश्य पूर्वावलोकन दिखाएँ'
                  : 'Show visual preview'
            }
            className="vv-discovery-lab-preview-toggle"
            onClick={() => setPreview((value) => !value)}
          >
            {preview ? (
              <Pause size={16} aria-hidden="true" />
            ) : (
              <Play size={16} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <div className="vv-discovery-lab-body">
        <div className={'vv-discovery-lab-status' + (available ? ' is-available' : '')}>
          {available ? (
            <>
              <span aria-hidden="true" />

              {hi ? 'इंटरैक्टिव डेमो' : 'Interactive demo'}
            </>
          ) : (
            <>
              <Clock size={13} aria-hidden="true" />

              {hi ? 'भविष्य की योजना' : 'Future experience'}
            </>
          )}
        </div>

        <h3>{lab.title[index]}</h3>

        <p className="vv-discovery-lab-description">{lab.description[index]}</p>

        <div className="vv-discovery-lab-footer">
          {lab.demo !== null ? (
            <a
              href="#hero-demo"
              className="vv-discovery-lab-launch"
              aria-label={
                hi ? lab.title[index] + ' का डेमो देखें' : 'Launch ' + lab.title[index] + ' demo'
              }
              onClick={() => {
                if (lab.demo !== null) {
                  onLaunchDemo(lab.demo);
                }
              }}
            >
              <PlayCircle size={18} aria-hidden="true" />

              <span>{hi ? 'प्रयोगशाला खोलें' : 'Launch laboratory'}</span>

              <ArrowUpRight size={17} aria-hidden="true" />
            </a>
          ) : lab.destination ? (
            <a href={lab.destination} className="vv-discovery-lab-launch">
              <PlayCircle size={18} aria-hidden="true" />

              <span>{hi ? '3D स्टूडियो खोलें' : 'Explore 3D studio'}</span>

              <ArrowUpRight size={17} aria-hidden="true" />
            </a>
          ) : (
            <span className="vv-discovery-lab-future">
              <Clock size={16} aria-hidden="true" />

              {hi ? 'विकास की योजना में' : 'Planned for future release'}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}

export function LearningJourney({
  locale,
  onLaunchDemo,
}: Readonly<{
  locale: Locale;
  onLaunchDemo: (demo: HeroDemo) => void;
}>) {
  const hi = locale === 'hi';

  const reducedMotion = useSafeReducedMotion();

  const sectionRef = useRef<HTMLElement>(null);

  const visible = useInView(sectionRef, {
    amount: 0.15,
  });

  const [viewportRef, api] = useEmblaCarousel({
    align: 'start',
    containScroll: 'trimSnaps',
    loop: false,
    slidesToScroll: 1,
    dragFree: false,
    duration: reducedMotion ? 0 : 25,
  });

  const [navigation, setNavigation] = useState({
    previous: false,
    next: false,
    selected: 0,
    count: 0,
  });

  const [autoplay, setAutoplay] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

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

    // eslint-disable-next-line react-hooks/set-state-in-effect
    sync();

    api.on('select', sync);
    api.on('reInit', sync);

    return () => {
      api.off('select', sync);
      api.off('reInit', sync);
    };
  }, [api, sync]);

  useEffect(() => {
    if (
      !api ||
      !autoplay ||
      !visible ||
      hovered ||
      focused ||
      reducedMotion ||
      navigation.count < 2
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      if (document.hidden) return;

      if (api.canScrollNext()) {
        api.scrollNext();
      } else {
        api.scrollTo(0);
      }
    }, 6500);

    return () => window.clearInterval(timer);
  }, [api, autoplay, visible, hovered, focused, reducedMotion, navigation.count]);

  return (
    <section
      ref={sectionRef}
      id="how-it-works"
      aria-labelledby="laboratory-heading"
      className="vv-discovery-labs"
    >
      <span id="explore" className="vv-discovery-labs-anchor" aria-hidden="true" />

      <div className="vv-marketing-container vv-discovery-labs-inner">
        <motion.div
          className="vv-discovery-labs-heading"
          initial={false}
          whileInView={reducedMotion ? undefined : { opacity: [0.8, 1], y: [10, 0] }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.45 }}
        >
          <div>
            <p className="vv-discovery-labs-eyebrow">
              <FlaskConical size={15} aria-hidden="true" />

              {hi ? 'सीखने की असीम संभावनाएँ' : 'Learning without limits'}
            </p>

            <h2 id="laboratory-heading">
              {hi ? 'प्रयोगशालाओं की दुनिया में प्रवेश करें।' : 'Step inside a learning lab.'}
            </h2>

            <p className="vv-discovery-labs-description">
              {hi
                ? 'अवधारणाओं को देखें, प्रयोग करें और अपने अनुभव से समझें।'
                : 'Discover concepts through experiments, interactive models and visual exploration.'}
            </p>
          </div>

          <span className="vv-discovery-labs-hint">
            <MousePointer2 size={15} aria-hidden="true" />

            {hi ? 'खींचें और खोजें' : 'Drag to discover'}
          </span>
        </motion.div>

        <div
          className="vv-discovery-carousel"
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onFocusCapture={() => setFocused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
              setFocused(false);
            }
          }}
        >
          <div
            className="vv-discovery-carousel-viewport"
            ref={viewportRef}
            tabIndex={0}
            role="group"
            aria-label={hi ? 'इंटरैक्टिव प्रयोगशालाएँ' : 'Interactive laboratories'}
            onKeyDown={(event) => {
              if (event.target !== event.currentTarget) {
                return;
              }

              if (event.key === 'ArrowLeft') {
                event.preventDefault();
                api?.scrollPrev();
              }

              if (event.key === 'ArrowRight') {
                event.preventDefault();
                api?.scrollNext();
              }
            }}
          >
            <div className="vv-discovery-carousel-track">
              {laboratories.map((laboratory) => (
                <div key={laboratory.id} className="vv-discovery-carousel-slide">
                  <LaboratoryCard
                    laboratory={laboratory}
                    locale={locale}
                    onLaunchDemo={onLaunchDemo}
                  />
                </div>
              ))}
            </div>
          </div>

          {navigation.count > 1 && (
            <>
              <button
                type="button"
                className="vv-discovery-carousel-arrow is-previous"
                aria-label={hi ? 'पिछला' : 'Previous'}
                disabled={!navigation.previous}
                onClick={() => api?.scrollPrev()}
              >
                <ChevronLeft size={22} aria-hidden="true" />
              </button>

              <button
                type="button"
                className="vv-discovery-carousel-arrow is-next"
                aria-label={hi ? 'अगला' : 'Next'}
                disabled={!navigation.next}
                onClick={() => api?.scrollNext()}
              >
                <ChevronRight size={22} aria-hidden="true" />
              </button>
            </>
          )}
        </div>

        {navigation.count > 1 && (
          <div className="vv-discovery-carousel-footer">
            <div
              className="vv-discovery-carousel-pagination"
              aria-label={hi ? 'प्रयोगशाला पृष्ठ' : 'Laboratory pages'}
            >
              {Array.from({ length: navigation.count }, (_, index) => (
                <button
                  key={index}
                  type="button"
                  aria-label={(hi ? 'पृष्ठ ' : 'Page ') + (index + 1)}
                  aria-current={navigation.selected === index ? 'true' : undefined}
                  onClick={() => api?.scrollTo(index)}
                />
              ))}
            </div>

            {!reducedMotion && (
              <button
                type="button"
                className="vv-discovery-carousel-autoplay"
                aria-pressed={autoplay}
                onClick={() => setAutoplay((value) => !value)}
              >
                {autoplay ? (
                  <Pause size={14} aria-hidden="true" />
                ) : (
                  <Play size={14} aria-hidden="true" />
                )}

                {autoplay ? (hi ? 'रोकें' : 'Pause carousel') : hi ? 'स्वतः चलाएँ' : 'Autoplay'}
              </button>
            )}
          </div>
        )}

        <div className="vv-discovery-labs-note">
          <Sparkles size={15} aria-hidden="true" />

          <span>
            {hi
              ? 'हर अवधारणा को एक नए दृष्टिकोण से समझें।'
              : 'A different way to experience every concept.'}
          </span>
        </div>
      </div>
    </section>
  );
}
