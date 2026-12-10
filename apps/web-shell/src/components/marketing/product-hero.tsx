'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';

import { GeometryPreview } from './geometry-preview';
import type { Locale } from '@/lib/i18n/public-messages';

const faces = [
  'rotateY(0deg)',
  'rotateY(90deg)',
  'rotateY(180deg)',
  'rotateY(270deg)',
  'rotateX(90deg)',
  'rotateX(-90deg)',
];

export function ProductHero({ locale }: Readonly<{ locale: Locale }>) {
  const hi = locale === 'hi';
  const [slide, setSlide] = useState(0);
  const [angle, setAngle] = useState(25);
  const [zoom, setZoom] = useState(1);

  function move(direction: number) {
    setSlide((current) => (current + direction + 2) % 2);
  }

  return (
    <section
      id="hero-demo"
      className="vv-premium-hero vv-marketing-container grid items-center gap-10 py-12 lg:grid-cols-2 lg:py-20"
    >
      <div>
        <p className="vv-hero-eyebrow mb-5 font-semibold text-secondary">
          {hi ? 'खोजें। जानें। समझें।' : 'Discover. Explore. Understand.'}
        </p>

        <h1 className="vv-display-heading">
          {hi ? 'सिर्फ पढ़ें नहीं।' : 'Don’t just study.'}
          <span className="block text-primary">
            {hi ? 'सीखने का अनुभव करें।' : 'Experience learning.'}
          </span>
        </h1>

        <p className="vv-hero-description mt-6 max-w-xl text-lg leading-relaxed text-muted">
          {hi
            ? 'प्रयोग और दृश्य उदाहरणों से अवधारणाएँ समझें।'
            : 'Make abstract concepts tangible with interactive experiments and visual explanations.'}
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/register"
            className="vv-hero-primary rounded-xl bg-primary px-6 py-4 font-semibold text-white"
          >
            {hi ? 'शुरू करें' : 'Get started'}
          </Link>

          <Link
            href="/#explore"
            className="vv-hero-secondary rounded-xl border border-slate-200 bg-white px-6 py-4 font-semibold"
          >
            {hi ? 'विषय खोजें' : 'Explore learning'}
          </Link>
        </div>

        <p className="mt-5 text-sm text-muted">
          {hi
            ? 'प्रस्तावित पायलट: कक्षा 6–8, गणित, अंग्रेज़ी और हिंदी।'
            : 'Planned CBSE/NCERT pilot: Classes 6–8 · Mathematics, English and Hindi.'}
        </p>
      </div>

      <div className="vv-hero-demo min-w-0">
        <div className="mb-3 flex items-center justify-between gap-2">
          <span aria-live="polite" className="text-sm font-semibold text-secondary">
            {hi ? 'इंटरैक्टिव डेमो' : 'Interactive demo'}
            {' · '}
            {slide + 1}/2
          </span>

          <div className="flex gap-2">
            <button
              type="button"
              aria-label={hi ? 'पिछला डेमो' : 'Previous demo'}
              onClick={() => move(-1)}
              className="grid min-h-11 min-w-11 place-items-center rounded-lg border border-slate-200 bg-white"
            >
              <ChevronLeft size={20} aria-hidden="true" />
            </button>

            <button
              type="button"
              aria-label={hi ? 'अगला डेमो' : 'Next demo'}
              onClick={() => move(1)}
              className="grid min-h-11 min-w-11 place-items-center rounded-lg border border-slate-200 bg-white"
            >
              <ChevronRight size={20} aria-hidden="true" />
            </button>
          </div>
        </div>

        {slide === 0 ? (
          <div lang="en">
            <GeometryPreview />
          </div>
        ) : (
          <div className="vv-marketing-card">
            <h2 className="text-xl font-bold">{hi ? 'घन को घुमाएँ' : 'Explore a cube'}</h2>

            <div
              className="mt-4 grid h-64 place-items-center overflow-hidden rounded-2xl bg-primary-soft"
              style={{ perspective: 600 }}
            >
              <div
                className="relative size-24"
                aria-hidden="true"
                style={{
                  transformStyle: 'preserve-3d',
                  transform: `rotateX(-25deg) rotateY(${angle}deg) scale(${zoom})`,
                }}
              >
                {faces.map((rotation, index) => (
                  <div
                    key={rotation}
                    className="absolute inset-0 grid place-items-center border-2 border-primary bg-indigo-200/90 text-xl font-bold text-primary"
                    style={{
                      transform: `${rotation} translateZ(48px)`,
                    }}
                  >
                    {index + 1}
                  </div>
                ))}
              </div>
            </div>

            <label className="mt-4 block">
              {hi ? 'घुमाव' : 'Rotation'}: {angle}°
              <input
                className="block min-h-11 w-full accent-primary"
                type="range"
                min="0"
                max="360"
                value={angle}
                onChange={(event) => {
                  setAngle(Number(event.target.value));
                }}
              />
            </label>

            <label className="mt-4 block">
              {hi ? 'ज़ूम' : 'Zoom'}: {zoom.toFixed(1)}×
              <input
                className="block min-h-11 w-full accent-primary"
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

            <button
              type="button"
              className="mt-3 min-h-11 font-semibold text-primary"
              onClick={() => {
                setAngle(25);
                setZoom(1);
              }}
            >
              {hi ? 'रीसेट' : 'Reset'}
            </button>

            <p className="text-sm text-muted">
              {hi
                ? 'घन के छह वर्गाकार फलक होते हैं।'
                : 'A cube has six square faces, twelve edges and eight vertices.'}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
