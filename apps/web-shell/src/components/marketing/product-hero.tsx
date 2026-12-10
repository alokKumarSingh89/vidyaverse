'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';

import {
  ArrowRight,
  Atom,
  Box,
  ChevronLeft,
  ChevronRight,
  Languages,
  MousePointer2,
  Orbit,
  Pause,
  Play,
  PlayCircle,
  RotateCcw,
  Shapes,
  Sparkles,
} from 'lucide-react';

import { motion } from 'motion/react';
import { useSafeReducedMotion } from '@/hooks/use-safe-reduced-motion';

import { GeometryPreview } from './geometry-preview';

import type { Locale } from '@/lib/i18n/public-messages';

const HeroLearningScene = dynamic(
  () => import('../visualization/hero-learning-scene'),
  {
    ssr: false,
    loading: () => (
      <div className="vv-learning-hero-loading">
        <span className="vv-learning-hero-spinner" />
      </div>
    ),
  },
);

export type HeroDemo = 0 | 1;

type Experience = 'cube' | 'geometry' | 'space' | 'molecule';

const experiences = [
  {
    id: 'cube',
    icon: Box,
    en: '3D shapes',
    hi: '3D आकृतियाँ',
  },
  {
    id: 'geometry',
    icon: Shapes,
    en: 'Geometry',
    hi: 'ज्यामिति',
  },
  {
    id: 'space',
    icon: Orbit,
    en: 'Space',
    hi: 'अंतरिक्ष',
  },
  {
    id: 'molecule',
    icon: Atom,
    en: 'Molecules',
    hi: 'अणु',
  },
] as const;

const facts = {
  cube: [
    { value: '6', en: 'Faces', hi: 'फलक' },
    { value: '12', en: 'Edges', hi: 'किनारे' },
    { value: '8', en: 'Vertices', hi: 'शीर्ष' },
  ],
  space: [
    { value: '8', en: 'Planets', hi: 'ग्रह' },
    { value: '1', en: 'Star', hi: 'तारा' },
    { value: '3D', en: 'Orbits', hi: 'कक्षाएँ' },
  ],
  molecule: [
    { value: 'H₂O', en: 'Formula', hi: 'सूत्र' },
    { value: '3', en: 'Atoms', hi: 'परमाणु' },
    { value: '104.5°', en: 'Bond angle', hi: 'बंध कोण' },
  ],
} as const;

const titles = {
  cube: {
    en: 'Explore a cube',
    hi: 'घन को घुमाएँ',
  },
  geometry: {
    en: 'Discover geometry',
    hi: 'ज्यामिति खोजें',
  },
  space: {
    en: 'Explore the solar system',
    hi: 'सौर मंडल खोजें',
  },
  molecule: {
    en: 'Inside a water molecule',
    hi: 'पानी के अणु को समझें',
  },
} as const;

function ModelFallback({
  mode,
  locale,
  rotation,
  zoom,
}: Readonly<{
  mode: Exclude<Experience, 'geometry'>;
  locale: Locale;
  rotation: number;
  zoom: number;
}>) {
  return (
    <div className="vv-learning-hero-fallback">
      <svg
        viewBox="0 0 320 220"
        role="img"
        aria-label={titles[mode][locale]}
      >
        {mode === 'cube' && (
          <g
            transform={
              'translate(160 110) scale(' +
              zoom +
              ') rotate(' +
              rotation +
              ')'
            }
          >
            <polygon
              points="-65,-35 0,-75 65,-35 0,5"
              fill="#818cf8"
              stroke="#c7d2fe"
              strokeWidth="2"
            />

            <polygon
              points="-65,-35 0,5 0,80 -65,40"
              fill="#4338ca"
              stroke="#c7d2fe"
              strokeWidth="2"
            />

            <polygon
              points="0,5 65,-35 65,40 0,80"
              fill="#6366f1"
              stroke="#c7d2fe"
              strokeWidth="2"
            />
          </g>
        )}

        {mode === 'space' && (
          <g>
            {Array.from({ length: 8 }, (_, index) => {
              const radius = 30 + index * 16;
              const angle = index * 0.9;

              return (
                <g key={index}>
                  <ellipse
                    cx="160"
                    cy="110"
                    rx={radius}
                    ry={radius * 0.55}
                    fill="none"
                    stroke="#64748b"
                    strokeWidth="0.8"
                  />

                  <circle
                    cx={160 + Math.cos(angle) * radius}
                    cy={110 + Math.sin(angle) * radius * 0.55}
                    r={index === 4 ? 9 : 4}
                    fill={index === 2 ? '#60a5fa' : '#cbd5e1'}
                  />
                </g>
              );
            })}

            <circle
              cx="160"
              cy="110"
              r="18"
              fill="#fbbf24"
            />
          </g>
        )}

        {mode === 'molecule' && (
          <g>
            <path
              d="M160 90 L90 145 M160 90 L230 145"
              stroke="#94a3b8"
              strokeWidth="13"
              strokeLinecap="round"
            />

            <circle cx="160" cy="90" r="36" fill="#ef4444" />
            <circle cx="90" cy="145" r="23" fill="#f8fafc" />
            <circle cx="230" cy="145" r="23" fill="#f8fafc" />
          </g>
        )}
      </svg>

      <span>
        {locale === 'hi'
          ? 'सरल दृश्य मॉडल'
          : 'Simplified visual model'}
      </span>
    </div>
  );
}

export function ProductHero({
  locale,
  slide,
  onSlideChange,
}: Readonly<{
  locale: Locale;
  slide: HeroDemo;
  onSlideChange: (slide: HeroDemo) => void;
}>) {
  const hi = locale === 'hi';

  const reducedMotion = useSafeReducedMotion();

  const [additionalMode, setAdditionalMode] = useState<
    'space' | 'molecule' | null
  >(null);

  const [previousSlide, setPreviousSlide] = useState(slide);

  const [requestedPlaying, setRequestedPlaying] =
    useState<boolean | null>(null);

  const [rotation, setRotation] = useState(25);
  const [zoom, setZoom] = useState(1);
  const [revision, setRevision] = useState(0);

  if (previousSlide !== slide) {
    setPreviousSlide(slide);
    setAdditionalMode(null);
  }

  const experience: Experience =
    additionalMode ?? (slide === 0 ? 'cube' : 'geometry');

  const playing =
    requestedPlaying ?? (reducedMotion === false);

  const activeIndex = experiences.findIndex(
    (item) => item.id === experience,
  );

  function selectExperience(next: Experience) {
    if (next === 'cube' || next === 'geometry') {
      setAdditionalMode(null);
      onSlideChange(next === 'cube' ? 0 : 1);
    } else {
      setAdditionalMode(next);
    }
  }

  function move(direction: -1 | 1) {
    const index =
      (activeIndex + direction + experiences.length) %
      experiences.length;

    selectExperience(experiences[index].id);
  }

  function reset() {
    setRotation(25);
    setZoom(1);
    setRevision((value) => value + 1);
  }

  const transition = {
    duration: reducedMotion ? 0 : 0.55,
  };

  return (
    <section
      id="hero-demo"
      className="vv-learning-hero"
      aria-labelledby="hero-heading"
    >
      <div
        className="vv-learning-hero-ambient"
        aria-hidden="true"
      />

      <div className="vv-marketing-container vv-learning-hero-inner">
        <motion.div
          className="vv-learning-hero-copy"
          initial={
            reducedMotion
              ? false
              : { opacity: 0, y: 16 }
          }
          animate={{ opacity: 1, y: 0 }}
          transition={transition}
        >
          <div className="vv-learning-hero-eyebrow">
            <Sparkles size={15} aria-hidden="true" />

            {hi
              ? 'सीखने का एक नया आयाम'
              : 'A new dimension of learning'}
          </div>

          <h1 id="hero-heading">
            {hi ? 'सिर्फ पढ़ें नहीं।' : 'Don’t just study it.'}

            <span className="vv-learning-hero-gradient">
              {hi ? 'अनुभव करें।' : 'Experience it.'}
            </span>
          </h1>

          <p className="vv-learning-hero-description">
            {hi
              ? 'इंटरैक्टिव 2D और 3D अनुभवों के साथ विज्ञान, गणित और दुनिया की खोज करें। देखें, प्रयोग करें और समझें।'
              : 'Explore the universe, experiment with science and discover how things work through interactive 2D and 3D learning.'}
          </p>

          <div className="vv-learning-hero-actions">
            <Link
              href="/register"
              className="vv-learning-hero-primary"
            >
              {hi ? 'सीखना शुरू करें' : 'Start exploring'}
              <ArrowRight size={18} aria-hidden="true" />
            </Link>

            <button
              type="button"
              className="vv-learning-hero-secondary"
              onClick={() => {
                selectExperience('cube');

                document
                  .getElementById('hero-learning-lab')
                  ?.focus();
              }}
            >
              <PlayCircle size={19} aria-hidden="true" />

              {hi ? 'डेमो आज़माएँ' : 'Try a live demo'}
            </button>
          </div>

          <div className="vv-learning-hero-benefits">
            <span>
              <Shapes size={17} aria-hidden="true" />
              {hi ? 'दृश्य अवधारणाएँ' : 'Visual learning'}
            </span>

            <span>
              <Box size={17} aria-hidden="true" />
              {hi ? 'इंटरैक्टिव 3D' : 'Interactive 3D'}
            </span>

            <span>
              <Languages size={17} aria-hidden="true" />
              {hi ? 'हिंदी और अंग्रेज़ी' : 'English & Hindi'}
            </span>
          </div>

          <div className="vv-learning-hero-pilot">
            <span className="vv-learning-hero-pilot-dot" />

            <p>
              {hi
                ? 'प्रस्तावित CBSE/NCERT पायलट: कक्षा 6–8 · गणित, अंग्रेज़ी और हिंदी।'
                : 'Planned CBSE/NCERT pilot: Classes 6–8 · Mathematics, English and Hindi.'}
            </p>
          </div>
        </motion.div>

        <motion.div
          id="hero-learning-lab"
          tabIndex={-1}
          className="vv-learning-hero-lab"
          role="region"
          aria-label={
            hi
              ? 'इंटरैक्टिव सीखने के अनुभव'
              : 'Interactive learning experiences'
          }
          initial={
            reducedMotion
              ? false
              : { opacity: 0, y: 18 }
          }
          animate={{ opacity: 1, y: 0 }}
          transition={{
            ...transition,
            delay: reducedMotion ? 0 : 0.1,
          }}
        >
          <div className="vv-learning-hero-toolbar">
            <div>
              <div className="vv-learning-hero-status">
                <span />

                {hi
                  ? 'इंटरैक्टिव लर्निंग लैब'
                  : 'Interactive learning lab'}
              </div>

              <h2>{titles[experience][locale]}</h2>
            </div>

            <div className="vv-learning-hero-navigation">
              <button
                type="button"
                aria-label={hi ? 'पिछला डेमो' : 'Previous demo'}
                onClick={() => move(-1)}
              >
                <ChevronLeft size={19} aria-hidden="true" />
              </button>

              <button
                type="button"
                aria-label={hi ? 'अगला डेमो' : 'Next demo'}
                onClick={() => move(1)}
              >
                <ChevronRight size={19} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div
            className="vv-learning-hero-tabs"
            role="group"
            aria-label={hi ? 'डेमो चुनें' : 'Select demonstration'}
          >
            {experiences.map((item) => {
              const Icon = item.icon;

              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={experience === item.id}
                  onClick={() => selectExperience(item.id)}
                >
                  <Icon size={16} aria-hidden="true" />
                  {item[locale]}
                </button>
              );
            })}
          </div>

          <div
            className="vv-learning-hero-model"
            hidden={experience === 'geometry'}
          >
            {experience !== 'geometry' && (
              <>
                <div className="vv-learning-hero-grid" />

                <HeroLearningScene
                  key={experience + ':' + revision}
                  mode={experience}
                  playing={playing}
                  rotation={rotation}
                  zoom={zoom}
                  label={titles[experience][locale]}
                  fallback={
                    <ModelFallback
                      mode={experience}
                      locale={locale}
                      rotation={rotation}
                      zoom={zoom}
                    />
                  }
                />

                <div className="vv-learning-hero-model-label">
                  <Box size={13} aria-hidden="true" />
                  {hi ? 'दृश्य मॉडल' : 'Visual model'}
                </div>

                <div className="vv-learning-hero-model-controls">
                  <button
                    type="button"
                    onClick={() => setRequestedPlaying(!playing)}
                    aria-label={
                      playing
                        ? hi ? 'रोकें' : 'Pause animation'
                        : hi ? 'चलाएँ' : 'Play animation'
                    }
                  >
                    {playing ? (
                      <Pause size={16} aria-hidden="true" />
                    ) : (
                      <Play size={16} aria-hidden="true" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={reset}
                    aria-label={hi ? 'रीसेट' : 'Reset'}
                  >
                    <RotateCcw size={16} aria-hidden="true" />
                  </button>
                </div>
              </>
            )}
          </div>

          <div
            className="vv-learning-hero-geometry"
            hidden={experience !== 'geometry'}
            lang="en"
          >
            <GeometryPreview />
          </div>

          {experience !== 'geometry' && (
            <>
              <div className="vv-learning-hero-facts">
                {facts[experience].map((fact) => (
                  <div key={fact.en}>
                    <strong>{fact.value}</strong>
                    <span>{fact[locale]}</span>
                  </div>
                ))}
              </div>

              {experience === 'cube' && (
                <div className="vv-learning-hero-sliders">
                  <label>
                    <span>
                      {hi ? 'घुमाव' : 'Rotation'}
                      <strong>{rotation}°</strong>
                    </span>

                    <input
                      type="range"
                      min="0"
                      max="360"
                      value={rotation}
                      onChange={(event) =>
                        setRotation(Number(event.target.value))
                      }
                    />
                  </label>

                  <label>
                    <span>
                      {hi ? 'ज़ूम' : 'Zoom'}
                      <strong>{zoom.toFixed(1)}×</strong>
                    </span>

                    <input
                      type="range"
                      min="0.6"
                      max="1.5"
                      step="0.1"
                      value={zoom}
                      onChange={(event) =>
                        setZoom(Number(event.target.value))
                      }
                    />
                  </label>
                </div>
              )}

              <div className="vv-learning-hero-hint">
                <MousePointer2 size={13} aria-hidden="true" />

                {hi
                  ? 'खींचकर घुमाएँ · स्क्रॉल करके ज़ूम करें'
                  : 'Drag to orbit · Scroll or pinch to zoom'}
              </div>

              {experience !== 'cube' && (
                <p className="vv-learning-hero-model-note">
                  {hi
                    ? 'शिक्षण हेतु सरल मॉडल। वास्तविक पैमाने पर नहीं।'
                    : 'Illustrative learning model. Not to scale.'}
                </p>
              )}
            </>
          )}
        </motion.div>
      </div>
    </section>
  );
}
