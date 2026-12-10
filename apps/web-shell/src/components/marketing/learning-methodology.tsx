'use client';

import { useState } from 'react';
import { Atom, Cog, Orbit, RotateCcw } from 'lucide-react';

import { SectionHeading } from '@/components/ui/section-heading';
import { ExplorationWorkspace } from '@/components/visualization/exploration-workspace';
import { localize } from '@/lib/public/catalog';

import type { Locale } from '@/lib/i18n/public-messages';

import { ExplorationCanvas } from './exploration/exploration-canvas';
import { explorationExperiences, type ExplorationId } from './exploration/exploration-content';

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

export function LearningMethodology({ locale }: Readonly<{ locale: Locale }>) {
  const hi = locale === 'hi';

  const [mode, setMode] = useState<ExplorationId>('space');

  const [states, setStates] = useState<Record<ExplorationId, ExplorationState>>({
    space: { ...defaultState },
    chemistry: { ...defaultState },
    engineering: { ...defaultState },
  });

  const state = states[mode];

  const experience =
    explorationExperiences.find((item) => item.id === mode) ?? explorationExperiences[0]!;

  function updateState(patch: Partial<ExplorationState>) {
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
      className="vv-marketing-container vv-marketing-section vv-methodology scroll-mt-28"
    >
      <span id="exploration-studio" aria-hidden="true" style={{ scrollMarginTop: 90 }} />
      <SectionHeading
        id="methodology-heading"
        title={hi ? 'करके सीखें' : 'Learning by doing.'}
        description={
          hi
            ? 'अवधारणाओं को देखें, बदलें और अपने अनुभव से समझें।'
            : 'Explore real concepts. Change your perspective. Discover how things work.'
        }
      />

      <div className="vv-exploration-studio">
        <div className="vv-exploration-sidebar">
          <p className="vv-exploration-kicker">{hi ? 'अपना अनुभव चुनें' : 'Choose your experience'}</p>

          <div
            role="group"
            aria-label={hi ? 'शैक्षिक अनुभव' : 'Learning experiences'}
            className="vv-exploration-selector"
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
                  <span className="vv-exploration-icon">
                    <Icon size={21} aria-hidden="true" />
                  </span>

                  <span>
                    <strong>{localize(item.title, locale)}</strong>
                    <small>{localize(item.category, locale)}</small>
                  </span>

                  <span className="vv-exploration-selection-dot" aria-hidden="true" />
                </button>
              );
            })}
          </div>

          <div className="vv-exploration-insight">
            <h3>{hi ? 'आप क्या सीखेंगे?' : 'What you will discover'}</h3>

            <p>{localize(experience.description, locale)}</p>

            <p>{localize(experience.insight, locale)}</p>
          </div>

          <dl className="vv-exploration-properties">
            {experience.properties.map((property) => (
              <div key={property.label[0]}>
                <dt>{localize(property.label, locale)}</dt>
                <dd>{property.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="vv-exploration-workspace">
          <div className="vv-exploration-toolbar">
            <div>
              <p className="vv-exploration-live">
                <span aria-hidden="true" />
                {hi ? 'इंटरैक्टिव मॉडल' : 'Interactive model'}
              </p>

              <h3>{localize(experience.title, locale)}</h3>
            </div>
          </div>

          <div className="vv-exploration-stage">
            <ExplorationWorkspace
              mode={mode}
              locale={locale}
              fallback={
                <div className="vv-svg-fallback">
                  <ExplorationCanvas
                    mode={mode}
                    angle={state.angle}
                    zoom={state.zoom}
                    labels={state.labels}
                    locale={locale}
                  />
                  <div className="vv-svg-fallback-reset">
                    <button
                      type="button"
                      className="vv-exploration-reset"
                      onClick={() => updateState(defaultState)}
                    >
                      <RotateCcw size={15} aria-hidden="true" />
                      {hi ? 'रीसेट करें' : 'Reset model'}
                    </button>
                  </div>
                  <div className="vv-exploration-controls">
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
                        aria-label={hi ? 'घूर्णन' : 'Model rotation'}
                        onChange={(event) => updateState({ angle: Number(event.target.value) })}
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
                        aria-label={hi ? 'ज़ूम' : 'Model zoom'}
                        onChange={(event) => updateState({ zoom: Number(event.target.value) })}
                      />
                    </label>
                  </div>

                  <div className="vv-exploration-footer">
                    <label className="vv-exploration-label-toggle">
                      <input
                        type="checkbox"
                        checked={state.labels}
                        onChange={(event) => updateState({ labels: event.target.checked })}
                      />

                      {hi ? 'वस्तुओं के नाम' : 'Object labels'}
                    </label>

                    <span>{hi ? 'सरल शैक्षिक मॉडल' : 'Simplified educational model'}</span>
                  </div>
                </div>
              }
            />
          </div>
        </div>
      </div>

      <p className="vv-exploration-disclaimer">
        {hi
          ? 'यह उदाहरण समझने के लिए है। आकार और दूरियाँ वास्तविक पैमाने पर नहीं हैं।'
          : 'Illustrative demonstrations. Sizes and distances are not to scale.'}
      </p>
    </section>
  );
}
