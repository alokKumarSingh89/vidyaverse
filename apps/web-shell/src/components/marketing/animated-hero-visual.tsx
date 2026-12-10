'use client';

import dynamic from 'next/dynamic';
import { useSafeReducedMotion } from '@/hooks/use-safe-reduced-motion';
import { useState } from 'react';

const HeroVisual = dynamic(
  () => import('../visualization/hero-visual'),
  {
    ssr: false,
    loading: () => (
      <div className="vv-hero-visual-fallback" />
    ),
  },
);

export function AnimatedHeroVisual({
  locale,
}: Readonly<{ locale: 'en' | 'hi' }>) {
  const reduced = useSafeReducedMotion();
  const [enabled, setEnabled] = useState(false);
  const [playing, setPlaying] = useState(true);

  const hi = locale === 'hi';
  const active = playing && reduced === false;

  return (
    <div className="vv-animated-hero-visual">
      {enabled ? (
        <>
          <HeroVisual playing={active} />
          <div className="vv-hero-visual-actions">
            <button
              type="button"
              onClick={() => setPlaying((value) => !value)}
            >
              {playing
                ? hi ? 'रोकें' : 'Pause'
                : hi ? 'चलाएँ' : 'Play'}
            </button>

            <button
              type="button"
              onClick={() => setEnabled(false)}
            >
              {hi ? 'बंद करें' : 'Close 3D'}
            </button>
          </div>
        </>
      ) : (
        <button
          type="button"
          className="vv-hero-launch-3d"
          onClick={() => setEnabled(true)}
        >
          {hi ? '3D मॉडल देखें' : 'Explore in 3D'}
        </button>
      )}
    </div>
  );
}
