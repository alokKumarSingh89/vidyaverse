'use client';

import { useState } from 'react';

import {
  Atom,
  Box,
  Cog,
  Orbit,
  RotateCcw,
} from 'lucide-react';

import { motion } from 'motion/react';
import { useSafeReducedMotion } from '@/hooks/use-safe-reduced-motion';

import { localize } from '@/lib/public/catalog';

import type { Locale } from '@/lib/i18n/public-messages';

import {
  ExplorationWorkspace,
} from '@/components/visualization/exploration-workspace';

import {
  ExplorationCanvas,
} from './exploration/exploration-canvas';

import {
  explorationExperiences,
  type ExplorationId,
} from './exploration/exploration-content';

interface ExplorationState {
  angle: number;
  zoom: number;
  labels: boolean;
}

const defaultState: ExplorationState = {
  angle: 30,
  zoom: 100,
  labels: true,
};

const icons = {
  space: Orbit,
  chemistry: Atom,
  engineering: Cog,
};

export function LearningMethodology({
  locale,
}: Readonly<{ locale: Locale }>) {
  const hi = locale === 'hi';
  const reducedMotion = useSafeReducedMotion();

  const [mode, setMode] =
    useState<ExplorationId>('space');

  const [states, setStates] = useState<
    Record<ExplorationId, ExplorationState>
  >({
    space: { ...defaultState },
    chemistry: { ...defaultState },
    engineering: { ...defaultState },
  });

  const state = states[mode];

  const experience =
    explorationExperiences.find(
      (item) => item.id === mode,
    ) ?? explorationExperiences[0]!;

  function updateState(
    patch: Partial<ExplorationState>,
  ) {
    setStates((previous) => ({
      ...previous,
      [mode]: {
        ...previous[mode],
        ...patch,
      },
    }));
  }

  return (
    <section
      id="how-it-works"
      aria-labelledby="methodology-heading"
      className="vv-marketing-container vv-marketing-section vv-real-studio"
    >
      <span
        id="exploration-studio"
        className="vv-studio-anchor"
        aria-hidden="true"
      />

      <motion.div
        className="vv-studio-heading"
        initial={false}
        whileInView={
          reducedMotion
            ? undefined
            : {
                opacity: [0.8, 1],
                y: [10, 0],
              }
        }
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.45 }}
      >
        <p className="vv-studio-eyebrow">
          <Box size={16} aria-hidden="true" />

          {hi
            ? 'विड्यावर्स खोज प्रयोगशाला'
            : 'VidyaVerse Exploration Studio'}
        </p>

        <h2 id="methodology-heading">
          {hi ? 'करके सीखें।' : 'Learning by doing.'}
        </h2>

        <p>
          {hi
            ? 'वास्तविक अवधारणाओं को देखें, बदलें और अपने अनुभव से समझें।'
            : 'Go beyond textbooks. Explore real concepts through interactive 3D models and visual experiments.'}
        </p>
      </motion.div>

      <div className="vv-studio-layout">
        <aside className="vv-studio-sidebar">
          <p className="vv-studio-sidebar-heading">
            {hi
              ? 'अपना अनुभव चुनें'
              : 'Choose your experience'}
          </p>

          <div
            className="vv-studio-experiences"
            role="group"
            aria-label={
              hi
                ? 'शैक्षिक अनुभव'
                : 'Learning experiences'
            }
          >
            {explorationExperiences.map((item) => {
              const Icon = icons[item.id];

              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={mode === item.id}
                  onClick={() => setMode(item.id)}
                >
                  <span className="vv-studio-experience-icon">
                    <Icon
                      size={21}
                      aria-hidden="true"
                    />
                  </span>

                  <span className="vv-studio-experience-copy">
                    <strong>
                      {localize(item.title, locale)}
                    </strong>

                    <small>
                      {localize(item.category, locale)}
                    </small>
                  </span>

                  <span
                    className="vv-studio-selection-dot"
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>

          <motion.div
            key={mode}
            className="vv-studio-insight"
            initial={{
              opacity: reducedMotion ? 1 : 0.65,
            }}
            animate={{ opacity: 1 }}
            transition={{
              duration: reducedMotion ? 0 : 0.25,
            }}
          >
            <h3>
              {hi
                ? 'आप क्या सीखेंगे?'
                : 'What you will discover'}
            </h3>

            <p>
              {localize(
                experience.description,
                locale,
              )}
            </p>

            <p>
              {localize(
                experience.insight,
                locale,
              )}
            </p>
          </motion.div>

          <dl className="vv-studio-properties">
            {experience.properties.map((property) => (
              <div key={property.label[0]}>
                <dt>
                  {localize(property.label, locale)}
                </dt>

                <dd>{property.value}</dd>
              </div>
            ))}
          </dl>
        </aside>

        <div className="vv-studio-main">
          <ExplorationWorkspace
            key={mode}
            mode={mode}
            locale={locale}
            fallback={
              <div className="vv-studio-2d">
                <div className="vv-studio-2d-stage">
                  <ExplorationCanvas
                    mode={mode}
                    angle={state.angle}
                    zoom={state.zoom}
                    labels={state.labels}
                    locale={locale}
                  />
                </div>

                <div className="vv-studio-2d-controls">
                  <label>
                    <span>
                      {hi ? 'घूर्णन' : 'Model rotation'}
                      <strong>{state.angle}°</strong>
                    </span>

                    <input
                      type="range"
                      min={0}
                      max={360}
                      step={1}
                      value={state.angle}
                      onChange={(event) =>
                        updateState({
                          angle: Number(event.target.value),
                        })
                      }
                    />
                  </label>

                  <label>
                    <span>
                      {hi ? 'ज़ूम' : 'Model zoom'}
                      <strong>{state.zoom}%</strong>
                    </span>

                    <input
                      type="range"
                      min={60}
                      max={140}
                      step={5}
                      value={state.zoom}
                      onChange={(event) =>
                        updateState({
                          zoom: Number(event.target.value),
                        })
                      }
                    />
                  </label>
                </div>

                <div className="vv-studio-2d-footer">
                  <label className="vv-studio-label-toggle">
                    <input
                      type="checkbox"
                      checked={state.labels}
                      onChange={(event) =>
                        updateState({
                          labels: event.target.checked,
                        })
                      }
                    />

                    {hi
                      ? 'वस्तुओं के नाम'
                      : 'Object labels'}
                  </label>

                  <button
                    type="button"
                    onClick={() =>
                      updateState(defaultState)
                    }
                  >
                    <RotateCcw
                      size={14}
                      aria-hidden="true"
                    />

                    {hi ? 'रीसेट करें' : 'Reset model'}
                  </button>
                </div>
              </div>
            }
          />
        </div>
      </div>

      <p className="vv-studio-disclaimer">
        {hi
          ? 'ये सरल शैक्षिक मॉडल हैं। आकार, दूरी और गति वास्तविक पैमाने पर नहीं हैं।'
          : 'Simplified educational demonstrations. Sizes, distances and animation speeds are not to scale.'}
      </p>
    </section>
  );
}
