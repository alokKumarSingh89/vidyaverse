'use client';

import { useState } from 'react';

import { motion } from 'motion/react';
import { useSafeReducedMotion } from '@/hooks/use-safe-reduced-motion';

import {
  weeklyActivity,
  weekDays,
} from '@/lib/public/learning-dashboard/demo-data';

import type {
  ActivityPeriod,
  DashboardLocale,
} from '@/lib/public/learning-dashboard/demo-data';

export function LearningActivityChart({
  locale,
}: Readonly<{
  locale: DashboardLocale;
}>) {
  const hi = locale === 'hi';

  const reducedMotion = useSafeReducedMotion();

  const [period, setPeriod] =
    useState<ActivityPeriod>('current');

  const [selectedDay, setSelectedDay] =
    useState(4);

  const values = weeklyActivity[period];

  const total = values.reduce(
    (sum, value) => sum + value,
    0,
  );

  const days = weekDays[locale];

  const baseline = 145;

  return (
    <article className="vv-dashboard-panel">
      <div className="vv-dashboard-panel-heading">
        <div>
          <h4>
            {hi
              ? 'सीखने की गतिविधि'
              : 'Learning activity'}
          </h4>

          <p>
            {total} {hi
              ? 'मिनट अध्ययन'
              : 'minutes of learning'}
          </p>
        </div>

        <select
          aria-label={
            hi
              ? 'अध्ययन अवधि'
              : 'Learning activity period'
          }
          value={period}
          onChange={(event) => {
            setPeriod(
              event.target.value === 'previous'
                ? 'previous'
                : 'current',
            );

            setSelectedDay(4);
          }}
        >
          <option value="current">
            {hi ? 'इस सप्ताह' : 'This week'}
          </option>

          <option value="previous">
            {hi
              ? 'पिछले सप्ताह'
              : 'Last week'}
          </option>
        </select>
      </div>

      <svg
        viewBox="0 0 360 178"
        className="vv-dashboard-chart"
        aria-hidden="true"
      >
        {[0, 30, 60, 90].map((tick) => {
          const y =
            baseline - tick * 1.4;

          return (
            <g key={tick}>
              <line
                x1={30}
                x2={350}
                y1={y}
                y2={y}
                stroke="#e2e8f0"
                strokeDasharray="3 4"
              />

              <text
                x={23}
                y={y + 4}
                textAnchor="end"
                fontSize={10}
                fill="#64748b"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {values.map((value, index) => {
          const height = value * 1.4;

          const x = 41 + index * 44;

          return (
            <g key={index}>
              <rect
                x={x}
                y={19}
                width={24}
                height={126}
                rx={5}
                fill="#f1f5f9"
              />

              <motion.rect
                x={x}
                width={24}
                rx={5}
                fill={
                  index === selectedDay
                    ? '#4338ca'
                    : '#a5b4fc'
                }
                initial={false}
                animate={{
                  y: baseline - height,
                  height,
                }}
                transition={{
                  duration:
                    reducedMotion ? 0 : 0.45,
                }}
              />

              <text
                x={x + 12}
                y={165}
                textAnchor="middle"
                fontSize={10}
                fill="#64748b"
              >
                {days[index]}
              </text>
            </g>
          );
        })}
      </svg>

      <div
        className="vv-dashboard-chart-days"
        role="group"
        aria-label={
          hi
            ? 'दिन चुनें'
            : 'Inspect daily learning activity'
        }
      >
        {days.map((day, index) => (
          <button
            key={index}
            type="button"
            aria-pressed={
              selectedDay === index
            }
            aria-label={
              day + ': ' +
              values[index] +
              (hi ? ' मिनट' : ' minutes')
            }
            onClick={() =>
              setSelectedDay(index)
            }
          >
            {day}
          </button>
        ))}
      </div>

      <div
        className="vv-dashboard-chart-summary"
        aria-live="polite"
      >
        <span>{days[selectedDay]}</span>

        <strong>
          {values[selectedDay]}
          {' '}
          {hi ? 'मिनट' : 'minutes'}
        </strong>
      </div>
    </article>
  );
}
