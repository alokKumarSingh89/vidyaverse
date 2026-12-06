'use client';

import { RotateCcw, Shapes } from 'lucide-react';
import { useId, useState } from 'react';

const DEFAULT_BASE = 8;
const DEFAULT_HEIGHT = 5;
const SCALE = 20;

export function GeometryPreview() {
  const [base, setBase] = useState(DEFAULT_BASE);
  const [height, setHeight] = useState(DEFAULT_HEIGHT);

  const patternId = useId();
  const titleId = useId();

  const area = (base * height) / 2;

  const originX = 40;
  const originY = 180;

  const endX = originX + base * SCALE;
  const apexX = originX + base * SCALE * 0.4;
  const apexY = originY - height * SCALE;

  function resetExperiment() {
    setBase(DEFAULT_BASE);
    setHeight(DEFAULT_HEIGHT);
  }

  return (
    <section
      id="interactive-demo"
      aria-labelledby={titleId}
      className="scroll-mt-28 rounded-3xl border border-line bg-surface p-5 shadow-panel sm:p-7"
    >
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-widest text-primary uppercase">
            Mathematics · Geometry
          </p>

          <h2 id={titleId} className="mt-2 text-xl font-bold tracking-tight text-heading">
            Area of a triangle
          </h2>

          <p className="mt-2 text-sm leading-6 text-muted">
            Change the dimensions to explore the formula.
          </p>
        </div>

        <span className="rounded-xl bg-primary-soft p-3 text-primary">
          <Shapes size={24} />
        </span>
      </div>

      <svg
        viewBox="0 0 340 220"
        role="img"
        aria-label={`Triangle with base ${base} centimetres and height ${height} centimetres`}
        className="w-full rounded-xl bg-canvas"
      >
        <defs>
          <pattern id={patternId} width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M20 0H0V20" fill="none" className="stroke-line" />
          </pattern>
        </defs>

        <rect width="340" height="220" fill={`url(#${patternId})`} />

        <polygon
          points={`${originX},${originY} ${endX},${originY} ${apexX},${apexY}`}
          className="fill-primary/15 stroke-primary"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />

        <line
          x1={apexX}
          y1={apexY}
          x2={apexX}
          y2={originY}
          className="stroke-success"
          strokeWidth="2"
          strokeDasharray="5 4"
        />

        <path d={`M${apexX} ${originY - 10}h10v10`} fill="none" className="stroke-success" />

        <text x={(originX + endX) / 2} y={200} textAnchor="middle" className="fill-body text-xs">
          {base} cm
        </text>

        <text x={apexX + 10} y={(apexY + originY) / 2} className="fill-success text-xs">
          {height} cm
        </text>
      </svg>

      <div className="mt-6 grid grid-cols-2 gap-5">
        <label className="block">
          <span className="flex items-center justify-between gap-2 text-sm">
            <span>Base</span>
            <strong className="text-heading">{base} cm</strong>
          </span>

          <input
            aria-label="Base"
            type="range"
            min={4}
            max={12}
            step={1}
            value={base}
            onChange={(event) => {
              setBase(Number(event.target.value));
            }}
            className="mt-3 w-full accent-primary"
          />
        </label>

        <label className="block">
          <span className="flex items-center justify-between gap-2 text-sm">
            <span>Height</span>
            <strong className="text-heading">{height} cm</strong>
          </span>

          <input
            aria-label="Height"
            type="range"
            min={2}
            max={8}
            step={1}
            value={height}
            onChange={(event) => {
              setHeight(Number(event.target.value));
            }}
            className="mt-3 w-full accent-primary"
          />
        </label>
      </div>

      <div
        aria-live="polite"
        className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-primary-soft p-4"
      >
        <div>
          <p className="text-xs font-semibold text-primary">Calculated area</p>

          <p className="mt-1 text-3xl font-bold tracking-tight text-primary tabular-nums">
            {area} cm²
          </p>
        </div>

        <span className="text-sm font-medium text-primary">
          ½ × {base} × {height}
        </span>
      </div>

      <div className="mt-4 flex justify-end">
        <button
          type="button"
          onClick={resetExperiment}
          className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted transition-colors hover:bg-surface-muted hover:text-primary"
        >
          <RotateCcw size={15} />
          Reset experiment
        </button>
      </div>
    </section>
  );
}
