'use client';

import { AnimatedHeroVisual } from './animated-hero-visual';

import { useState } from 'react';
import Link from 'next/link';

import {
  ArrowRight,
  Box,
  ChevronLeft,
  ChevronRight,
  Languages,
  PlayCircle,
  RotateCcw,
  Shapes,
} from 'lucide-react';

import { GeometryPreview } from './geometry-preview';
import type { Locale } from '@/lib/i18n/public-messages';

const faces = [
  { rotation: 'rotateY(0deg)', color: '#6366f1' },
  { rotation: 'rotateY(90deg)', color: '#4338ca' },
  { rotation: 'rotateY(180deg)', color: '#818cf8' },
  { rotation: 'rotateY(270deg)', color: '#4f46e5' },
  { rotation: 'rotateX(90deg)', color: '#a5b4fc' },
  { rotation: 'rotateX(-90deg)', color: '#3730a3' },
] as const;

const DEFAULT_ANGLE = 25;
const DEFAULT_ZOOM = 1;
const SLIDE_COUNT = 2;

export type HeroDemo = 0 | 1;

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

  const [angle, setAngle] = useState(DEFAULT_ANGLE);
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);

  const demonstrations = [hi ? '3D आकृतियाँ' : '3D shapes', hi ? 'ज्यामिति' : 'Geometry'];

  function move(direction: -1 | 1) {
    const next = (slide + direction + SLIDE_COUNT) % SLIDE_COUNT;
    onSlideChange(next === 0 ? 0 : 1);
  }

  function resetCube() {
    setAngle(DEFAULT_ANGLE);
    setZoom(DEFAULT_ZOOM);
  }

  return (
    <section
      id="hero-demo"
      aria-labelledby="hero-heading"
      className="vv-premium-hero vv-marketing-container"
    >
      <div className="vv-hero-copy">
        <p className="vv-hero-eyebrow">
          <span className="vv-hero-eyebrow-dot" aria-hidden="true" />

          {hi ? 'खोजें। जानें। समझें।' : 'Discover. Explore. Understand.'}
        </p>

        <h1 id="hero-heading" className="vv-display-heading vv-hero-heading vv-hero-animated-heading">
          {hi ? 'देखें। खोजें।' : 'See it. Explore it.'}

          <span className="block text-primary">{hi ? 'समझें।' : 'Understand it.'}</span>
        </h1>

        <p className="vv-hero-description">
          {hi
            ? 'इंटरैक्टिव 2D और 3D अनुभवों से शिक्षा को जीवंत बनाएँ। किताबों से आगे बढ़ें और समझें कि चीज़ें कैसे काम करती हैं।'
            : 'Bring learning to life with interactive 2D and 3D experiences. Go beyond textbooks and discover how things really work.'}
        </p>

        <AnimatedHeroVisual locale={locale} />
<div className="vv-hero-actions">
          <Link href="/register" className="vv-hero-primary">
            {hi ? 'शुरू करें' : 'Get started'}

            <ArrowRight size={18} aria-hidden="true" />
          </Link>

          <Link href="/#explore" className="vv-hero-secondary">
            <PlayCircle size={19} aria-hidden="true" />

            {hi ? 'सीखने के अनुभव खोजें' : 'Explore learning'}
          </Link>
        </div>

        <div className="vv-hero-benefits">
          <span>
            <Shapes size={18} aria-hidden="true" />

            {hi ? 'दृश्य अवधारणाएँ' : 'Visual concepts'}
          </span>

          <span>
            <Box size={18} aria-hidden="true" />

            {hi ? 'इंटरैक्टिव 3D' : 'Interactive 3D'}
          </span>

          <span>
            <Languages size={18} aria-hidden="true" />

            {hi ? 'हिंदी और अंग्रेज़ी' : 'English & Hindi'}
          </span>
        </div>

        <p className="vv-hero-pilot">
          {hi
            ? 'प्रस्तावित CBSE/NCERT पायलट: कक्षा 6–8 · गणित, अंग्रेज़ी और हिंदी।'
            : 'Planned CBSE/NCERT pilot: Classes 6–8 · Mathematics, English and Hindi.'}
        </p>
      </div>

      <div
        className="vv-hero-showcase"
        role="region"
        aria-roledescription="carousel"
        aria-label={hi ? 'इंटरैक्टिव सीखने के अनुभव' : 'Interactive learning experiences'}
      >
        <div className="vv-hero-demo">
          <div className="vv-hero-demo-toolbar">
            <div>
              <p className="vv-hero-demo-kicker">
                {hi ? 'इंटरैक्टिव लर्निंग लैब' : 'Interactive learning lab'}
              </p>

              <p className="vv-hero-demo-caption">{hi ? 'स्वयं प्रयोग करें' : 'Try it yourself'}</p>
            </div>

            <div className="vv-hero-demo-navigation">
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
            className="vv-hero-demo-selector"
            role="group"
            aria-label={hi ? 'डेमो चुनें' : 'Select demonstration'}
          >
            {demonstrations.map((label, index) => (
              <button
                key={index}
                type="button"
                aria-pressed={slide === index}
                className={slide === index ? 'is-active' : ''}
                onClick={() => onSlideChange(index === 0 ? 0 : 1)}
              >
                {index === 0 ? (
                  <Box size={16} aria-hidden="true" />
                ) : (
                  <Shapes size={16} aria-hidden="true" />
                )}

                {label}
              </button>
            ))}
          </div>

          <div className="vv-hero-demo-content">
            <div className="vv-hero-demo-panel" aria-hidden={slide !== 0} inert={slide !== 0}>
              <div className="vv-cube-demo">
                <div className="vv-cube-heading">
                  <div>
                    <p className="vv-cube-category">
                      {hi ? 'गणित · त्रिआयामी आकृतियाँ' : 'Mathematics · 3D geometry'}
                    </p>

                    <h2>{hi ? 'घन को घुमाएँ' : 'Explore a cube'}</h2>
                  </div>

                  <span className="vv-cube-heading-icon">
                    <Box size={23} aria-hidden="true" />
                  </span>
                </div>

                <div className="vv-cube-stage">
                  <span className="vv-cube-stage-label" aria-hidden="true">
                    3D
                  </span>

                  <div className="vv-cube-shadow" aria-hidden="true" />

                  <div
                    className="vv-cube-object"
                    aria-hidden="true"
                    style={{
                      transform: `rotateX(-25deg) rotateY(${angle}deg) scale(${zoom})`,
                    }}
                  >
                    {faces.map((face, index) => (
                      <div
                        key={face.rotation}
                        className="vv-cube-face"
                        style={{
                          backgroundColor: face.color,
                          transform: `${face.rotation} translateZ(56px)`,
                        }}
                      >
                        {index + 1}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="vv-cube-controls">
                  <label>
                    <span>
                      {hi ? 'घुमाव' : 'Rotation'}

                      <strong>{angle}°</strong>
                    </span>

                    <input
                      type="range"
                      min="0"
                      max="360"
                      value={angle}
                      onChange={(event) => {
                        setAngle(Number(event.target.value));
                      }}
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
                      onChange={(event) => {
                        setZoom(Number(event.target.value));
                      }}
                    />
                  </label>
                </div>

                <div className="vv-cube-properties">
                  <div>
                    <strong>6</strong>
                    <span>{hi ? 'फलक' : 'Faces'}</span>
                  </div>

                  <div>
                    <strong>12</strong>
                    <span>{hi ? 'किनारे' : 'Edges'}</span>
                  </div>

                  <div>
                    <strong>8</strong>
                    <span>{hi ? 'शीर्ष' : 'Vertices'}</span>
                  </div>
                </div>

                <div className="vv-cube-footer">
                  <span>{hi ? 'घुमाएँ और आकृति को समझें।' : 'Rotate, zoom and discover.'}</span>

                  <button type="button" onClick={resetCube}>
                    <RotateCcw size={15} aria-hidden="true" />

                    {hi ? 'रीसेट' : 'Reset'}
                  </button>
                </div>
              </div>
            </div>

            <div className="vv-hero-demo-panel" aria-hidden={slide !== 1} inert={slide !== 1}>
              <div lang="en" className="vv-hero-geometry">
                <GeometryPreview />
              </div>
            </div>
          </div>
        </div>

        <div className="vv-hero-pagination">
          {demonstrations.map((label, index) => (
            <button
              key={index}
              type="button"
              aria-label={hi ? `डेमो ${index + 1}: ${label}` : `Demo ${index + 1}: ${label}`}
              aria-pressed={slide === index}
              className={slide === index ? 'is-active' : ''}
              onClick={() => onSlideChange(index === 0 ? 0 : 1)}
            >
              <span />
            </button>
          ))}

          <span className="sr-only" aria-live="polite">
            {demonstrations[slide]} · {slide + 1}/{SLIDE_COUNT}
          </span>
        </div>
      </div>
    </section>
  );
}
