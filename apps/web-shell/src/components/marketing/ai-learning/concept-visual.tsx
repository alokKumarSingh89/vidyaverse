'use client';

import { useId, useState } from 'react';

import { motion } from 'motion/react';
import { useSafeReducedMotion } from '@/hooks/use-safe-reduced-motion';

import type {
  ConceptId,
  LearningLanguage,
} from '@/lib/public/ai-learning/contracts';

interface VisualProps {
  locale: LearningLanguage;
}

function FractionVisual({
  locale,
}: Readonly<VisualProps>) {
  const hi = locale === 'hi';

  const [total, setTotal] = useState(4);
  const [selected, setSelected] = useState(3);

  const reducedMotion = useSafeReducedMotion();

  const percentage = Math.round(
    (selected / total) * 100,
  );

  function changeTotal(value: number) {
    setTotal(value);
    setSelected((current) =>
      Math.min(current, value),
    );
  }

  function segment(index: number) {
    const start =
      (index / total) * Math.PI * 2 - Math.PI / 2;

    const end =
      ((index + 1) / total) *
        Math.PI * 2 -
      Math.PI / 2;

    const x1 = 110 + Math.cos(start) * 76;
    const y1 = 100 + Math.sin(start) * 76;

    const x2 = 110 + Math.cos(end) * 76;
    const y2 = 100 + Math.sin(end) * 76;

    return [
      'M 110 100',
      'L', x1, y1,
      'A 76 76 0',
      end - start > Math.PI ? 1 : 0,
      '1', x2, y2,
      'Z',
    ].join(' ');
  }

  return (
    <div className="vv-ai-visual">
      <svg
        viewBox="0 0 340 200"
        role="img"
        aria-label={
          selected + ' / ' + total
        }
      >
        {Array.from(
          { length: total },
          (_, index) => (
            <motion.path
              key={index}
              d={segment(index)}
              initial={false}
              animate={{
                fill:
                  index < selected
                    ? '#6366f1'
                    : '#e2e8f0',
              }}
              transition={{
                duration: reducedMotion ? 0 : 0.25,
              }}
              stroke="#ffffff"
              strokeWidth={3}
            />
          ),
        )}

        <text
          x={264}
          y={76}
          textAnchor="middle"
          fontSize={38}
          fontWeight={700}
          fill="#4338ca"
        >
          {selected}
        </text>

        <line
          x1={235}
          x2={293}
          y1={90}
          y2={90}
          stroke="#4338ca"
          strokeWidth={3}
        />

        <text
          x={264}
          y={130}
          textAnchor="middle"
          fontSize={38}
          fontWeight={700}
          fill="#4338ca"
        >
          {total}
        </text>

        <text
          x={264}
          y={160}
          textAnchor="middle"
          fontSize={14}
          fill="#64748b"
        >
          {percentage}%
        </text>
      </svg>

      <div className="vv-ai-visual-controls">
        <label>
          <span>
            {hi ? 'कुल बराबर भाग' : 'Equal parts'}
            <strong>{total}</strong>
          </span>

          <input
            type="range"
            min={2}
            max={8}
            step={1}
            value={total}
            onChange={(event) =>
              changeTotal(
                Number(event.target.value),
              )
            }
          />
        </label>

        <label>
          <span>
            {hi ? 'चुने हुए भाग' : 'Selected parts'}
            <strong>{selected}</strong>
          </span>

          <input
            type="range"
            min={0}
            max={total}
            step={1}
            value={selected}
            onChange={(event) =>
              setSelected(
                Number(event.target.value),
              )
            }
          />
        </label>
      </div>

      <p className="vv-ai-visual-note">
        {hi
          ? 'स्लाइडर बदलकर भिन्न का अनुभव करें।'
          : 'Move the sliders to explore how fractions change.'}
      </p>
    </div>
  );
}

function WaterVisual({
  locale,
}: Readonly<VisualProps>) {
  const hi = locale === 'hi';

  const id = useId();

  const [rotation, setRotation] = useState(0);
  const [labels, setLabels] = useState(true);

  const reducedMotion = useSafeReducedMotion();

  const angle = 104.5 / 2 * Math.PI / 180;

  const dx = Math.sin(angle) * 88;
  const dy = Math.cos(angle) * 88;

  return (
    <div className="vv-ai-visual">
      <svg
        viewBox="0 0 340 230"
        role="img"
        aria-label={
          hi
            ? 'जल अणु का द्विआयामी मॉडल'
            : 'Two-dimensional water molecule model'
        }
      >
        <defs>
          <radialGradient
            id={id + '-oxygen'}
            cx="30%"
            cy="25%"
          >
            <stop stopColor="#fca5a5" />
            <stop offset="1" stopColor="#dc2626" />
          </radialGradient>

          <radialGradient
            id={id + '-hydrogen'}
            cx="30%"
            cy="25%"
          >
            <stop stopColor="#ffffff" />
            <stop offset="1" stopColor="#94a3b8" />
          </radialGradient>
        </defs>

        <motion.g
          initial={false}
          animate={{ rotate: rotation }}
          transition={{
            duration: reducedMotion ? 0 : 0.15,
          }}
          style={{
            transformOrigin: '170px 115px',
          }}
        >
          {[-1, 1].map((direction) => (
            <g key={direction}>
              <line
                x1={170}
                y1={115}
                x2={170 + direction * dx}
                y2={115 - dy}
                stroke="#94a3b8"
                strokeWidth={13}
                strokeLinecap="round"
              />

              <circle
                cx={170 + direction * dx}
                cy={115 - dy}
                r={23}
                fill={'url(#' + id + '-hydrogen)'}
              />

              {labels && (
                <text
                  x={170 + direction * dx}
                  y={121 - dy}
                  textAnchor="middle"
                  fill="#334155"
                  fontSize={16}
                  fontWeight={700}
                >
                  H
                </text>
              )}
            </g>
          ))}

          <circle
            cx={170}
            cy={115}
            r={35}
            fill={'url(#' + id + '-oxygen)'}
          />

          {labels && (
            <text
              x={170}
              y={121}
              textAnchor="middle"
              fill="#ffffff"
              fontSize={18}
              fontWeight={700}
            >
              O
            </text>
          )}
        </motion.g>
      </svg>

      <div className="vv-ai-visual-facts">
        <span>H₂O</span>
        <span>104.5°</span>
        <span>
          {hi ? '3 परमाणु' : '3 atoms'}
        </span>
      </div>

      <div className="vv-ai-visual-controls">
        <label>
          <span>
            {hi ? 'अणु घुमाएँ' : 'Rotate molecule'}
            <strong>{rotation}°</strong>
          </span>

          <input
            type="range"
            min={0}
            max={360}
            step={5}
            value={rotation}
            onChange={(event) =>
              setRotation(
                Number(event.target.value),
              )
            }
          />
        </label>

        <label className="vv-ai-checkbox">
          <input
            type="checkbox"
            checked={labels}
            onChange={(event) =>
              setLabels(event.target.checked)
            }
          />

          {hi
            ? 'परमाणुओं के चिह्न'
            : 'Show atom labels'}
        </label>
      </div>
    </div>
  );
}

function EarthVisual({
  locale,
}: Readonly<VisualProps>) {
  const hi = locale === 'hi';

  const id = useId();

  const [rotation, setRotation] = useState(0);

  const radians = rotation * Math.PI / 180;

  const markerX = 254 - Math.cos(radians) * 40;

  const daylight = Math.cos(radians) >= 0;

  return (
    <div className="vv-ai-visual">
      <svg
        viewBox="0 0 340 200"
        role="img"
        aria-label={
          hi
            ? 'दिन और रात का मॉडल'
            : 'Day and night model'
        }
      >
        <defs>
          <radialGradient id={id + '-sun'}>
            <stop stopColor="#fef3c7" />
            <stop offset="1" stopColor="#f59e0b" />
          </radialGradient>

          <clipPath id={id + '-earth'}>
            <circle cx={254} cy={100} r={48} />
          </clipPath>
        </defs>

        <circle
          cx={64}
          cy={100}
          r={47}
          fill="#fef3c7"
        />

        <circle
          cx={64}
          cy={100}
          r={36}
          fill={'url(#' + id + '-sun)'}
        />

        {[64, 82, 100, 118, 136].map((y) => (
          <g key={y}>
            <line
              x1={115}
              y1={y}
              x2={193}
              y2={y}
              stroke="#f59e0b"
              strokeWidth={1.5}
              strokeDasharray="5 4"
            />

            <path
              d={
                'M 187 ' + (y - 4) +
                ' L 193 ' + y +
                ' L 187 ' + (y + 4)
              }
              stroke="#f59e0b"
              fill="none"
            />
          </g>
        ))}

        <circle
          cx={254}
          cy={100}
          r={48}
          fill="#172033"
        />

        <path
          d="M254 52 A48 48 0 0 0 254 148 Z"
          fill="#60a5fa"
        />

        <g clipPath={'url(#' + id + '-earth)'}>
          <ellipse
            cx={254}
            cy={100}
            rx={22}
            ry={48}
            fill="none"
            stroke="#94a3b8"
            strokeDasharray="3 3"
          />

          <line
            x1={206}
            x2={302}
            y1={100}
            y2={100}
            stroke="#94a3b8"
            strokeDasharray="3 3"
          />

          <circle
            cx={markerX}
            cy={100}
            r={7}
            fill={daylight ? '#0f766e' : '#fbbf24'}
            stroke="#ffffff"
            strokeWidth={2}
          />
        </g>

        <text
          x={64}
          y={166}
          textAnchor="middle"
          fontSize={13}
          fill="#64748b"
        >
          {hi ? 'सूर्य' : 'Sun'}
        </text>

        <text
          x={254}
          y={166}
          textAnchor="middle"
          fontSize={13}
          fill="#64748b"
        >
          {hi ? 'पृथ्वी' : 'Earth'}
        </text>
      </svg>

      <div
        className="vv-ai-visual-facts"
        aria-live="polite"
      >
        <span>
          {daylight
            ? hi ? 'दिन' : 'Daylight'
            : hi ? 'रात' : 'Night'}
        </span>

        <span>{rotation}°</span>
      </div>

      <div className="vv-ai-visual-controls">
        <label>
          <span>
            {hi ? 'पृथ्वी घुमाएँ' : 'Rotate Earth'}
            <strong>{rotation}°</strong>
          </span>

          <input
            type="range"
            min={0}
            max={360}
            step={5}
            value={rotation}
            onChange={(event) =>
              setRotation(
                Number(event.target.value),
              )
            }
          />
        </label>
      </div>

      <p className="vv-ai-visual-note">
        {hi
          ? 'चिह्नित स्थान को दिन और रात में जाते देखें।'
          : 'Follow the marked location as Earth rotates. Simplified illustration, not to scale.'}
      </p>
    </div>
  );
}

function NounVisual({
  locale,
}: Readonly<VisualProps>) {
  const hi = locale === 'hi';

  const words = [
    'The',
    'student',
    'reads',
    'a',
    'book',
  ];

  const [selected, setSelected] =
    useState<number[]>([]);

  const complete =
    selected.length === 2 &&
    selected.includes(1) &&
    selected.includes(4);

  function toggle(index: number) {
    setSelected((previous) =>
      previous.includes(index)
        ? previous.filter((value) => value !== index)
        : [...previous, index],
    );
  }

  return (
    <div className="vv-ai-visual vv-ai-nouns">
      <p>
        {hi
          ? 'वाक्य में संज्ञाएँ चुनें।'
          : 'Select the nouns in this sentence.'}
      </p>

      <div className="vv-ai-word-grid">
        {words.map((word, index) => {
          const active = selected.includes(index);

          const correct = index === 1 || index === 4;

          return (
            <button
              key={word}
              type="button"
              aria-pressed={active}
              data-result={
                active
                  ? correct ? 'correct' : 'incorrect'
                  : undefined
              }
              onClick={() => toggle(index)}
            >
              {word}
            </button>
          );
        })}
      </div>

      <div
        className="vv-ai-noun-feedback"
        aria-live="polite"
      >
        {complete
          ? hi
            ? 'सही! Student और book संज्ञाएँ हैं।'
            : 'Correct! Student and book are nouns.'
          : selected.length > 0
            ? hi
              ? 'व्यक्ति और वस्तु के नाम खोजें।'
              : 'Look for the person and the object.'
            : hi
              ? 'शब्दों पर क्लिक करें।'
              : 'Click the words to explore.'}
      </div>
    </div>
  );
}

export function ConceptVisual({
  concept,
  locale,
}: Readonly<
  VisualProps & {
    concept: ConceptId;
  }
>) {
  switch (concept) {
    case 'fractions':
      return <FractionVisual locale={locale} />;

    case 'water':
      return <WaterVisual locale={locale} />;

    case 'earth':
      return <EarthVisual locale={locale} />;

    case 'nouns':
      return <NounVisual locale={locale} />;
  }
}
