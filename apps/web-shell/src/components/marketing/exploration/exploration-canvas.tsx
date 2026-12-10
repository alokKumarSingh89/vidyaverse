import { useId } from 'react';

import type { Locale } from '@/lib/i18n/public-messages';

import type { ExplorationId } from './exploration-content';

interface ExplorationCanvasProps {
  mode: ExplorationId;
  angle: number;
  zoom: number;
  labels: boolean;
  locale: Locale;
}

const planets = [
  { en: 'Mercury', hi: 'बुध', orbit: 36, radius: 3, color: '#a8a29e', period: 0.24 },
  { en: 'Venus', hi: 'शुक्र', orbit: 57, radius: 6, color: '#fbbf24', period: 0.62 },
  { en: 'Earth', hi: 'पृथ्वी', orbit: 80, radius: 7, color: '#60a5fa', period: 1 },
  { en: 'Mars', hi: 'मंगल', orbit: 103, radius: 5, color: '#fb923c', period: 1.88 },
  { en: 'Jupiter', hi: 'बृहस्पति', orbit: 132, radius: 14, color: '#d6b18b', period: 11.86 },
  { en: 'Saturn', hi: 'शनि', orbit: 166, radius: 11, color: '#fde68a', period: 29.46 },
  { en: 'Uranus', hi: 'अरुण', orbit: 198, radius: 8, color: '#67e8f9', period: 84 },
  { en: 'Neptune', hi: 'वरुण', orbit: 228, radius: 8, color: '#818cf8', period: 164.8 },
] as const;

function Gear({
  x,
  radius,
  teeth,
  angle,
  fill,
}: Readonly<{
  x: number;
  radius: number;
  teeth: number;
  angle: number;
  fill: string;
}>) {
  return (
    <g transform={`translate(${x} 0) rotate(${angle})`}>
      {Array.from({ length: teeth }, (_, index) => (
        <rect
          key={index}
          x={-6}
          y={-radius - 7}
          width={12}
          height={15}
          rx={2}
          fill={fill}
          stroke="#9eb3cb"
          transform={`rotate(${(index * 360) / teeth})`}
        />
      ))}

      <circle r={radius} fill={fill} stroke="#cbd5e1" strokeWidth={2} />

      {[0, 90, 180, 270].map((position) => (
        <circle
          key={position}
          cx={radius * 0.57}
          r={radius * 0.16}
          fill="#17243a"
          transform={`rotate(${position})`}
        />
      ))}

      <circle r={radius * 0.23} fill="#17243a" stroke="#b4c7df" strokeWidth={3} />
    </g>
  );
}

export function ExplorationCanvas({
  mode,
  angle,
  zoom,
  labels,
  locale,
}: Readonly<ExplorationCanvasProps>) {
  const id = useId();
  const hi = locale === 'hi';

  const title =
    mode === 'space'
      ? hi
        ? 'सौर मंडल का मॉडल'
        : 'Solar system model'
      : mode === 'chemistry'
        ? hi
          ? 'जल के अणु का मॉडल'
          : 'Water molecule model'
        : hi
          ? 'यांत्रिक गियर का मॉडल'
          : 'Mechanical gears model';

  const modelTransform = `translate(300 170) scale(${zoom / 100})`;

  const bondAngle = (104.5 / 2) * (Math.PI / 180);
  const hydrogenX = Math.sin(bondAngle) * 96;
  const hydrogenY = Math.cos(bondAngle) * 96;

  return (
    <svg
      viewBox="0 0 600 340"
      role="img"
      aria-label={title}
      className="vv-exploration-svg"
      data-mode={mode}
    >
      <defs>
        <pattern id={`${id}-grid`} width="24" height="24" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="0.8" fill="#526581" />
        </pattern>

        <radialGradient id={`${id}-sun`}>
          <stop stopColor="#fff4b0" />
          <stop offset="1" stopColor="#f59e0b" />
        </radialGradient>

        <radialGradient id={`${id}-metal`} cx=".3" cy=".25">
          <stop stopColor="#dce7f4" />
          <stop offset="1" stopColor="#526d8b" />
        </radialGradient>

        <radialGradient id={`${id}-oxygen`} cx=".3" cy=".25">
          <stop stopColor="#fda4af" />
          <stop offset="1" stopColor="#be123c" />
        </radialGradient>

        <radialGradient id={`${id}-hydrogen`} cx=".3" cy=".25">
          <stop stopColor="#ffffff" />
          <stop offset="1" stopColor="#94a3b8" />
        </radialGradient>
      </defs>

      <rect width="600" height="340" fill={`url(#${id}-grid)`} opacity=".5" />

      <g transform={modelTransform} data-testid="exploration-model">
        {mode === 'space' && (
          <>
            {planets.map((planet, index) => {
              const radians = ((angle / planet.period + index * 49) * Math.PI) / 180;

              const x = planet.orbit * Math.cos(radians);
              const y = planet.orbit * 0.48 * Math.sin(radians);

              return (
                <g key={planet.en}>
                  <ellipse
                    rx={planet.orbit}
                    ry={planet.orbit * 0.48}
                    fill="none"
                    stroke="#526581"
                    strokeWidth="0.8"
                  />

                  <circle
                    cx={x}
                    cy={y}
                    r={planet.radius}
                    fill={planet.color}
                    data-testid="exploration-planet"
                  />

                  {planet.en === 'Saturn' && (
                    <ellipse
                      cx={x}
                      cy={y}
                      rx="19"
                      ry="5"
                      fill="none"
                      stroke="#fde68a"
                      strokeWidth="2"
                      transform={`rotate(-20 ${x} ${y})`}
                    />
                  )}

                  {labels && (
                    <text
                      x={x}
                      y={y + planet.radius + 12}
                      fill="#e2e8f0"
                      fontSize="10"
                      textAnchor="middle"
                    >
                      {hi ? planet.hi : planet.en}
                    </text>
                  )}
                </g>
              );
            })}

            <circle r="21" fill={`url(#${id}-sun)`} />

            {labels && (
              <text y="36" fill="#fef3c7" fontSize="12" textAnchor="middle">
                {hi ? 'सूर्य' : 'Sun'}
              </text>
            )}
          </>
        )}

        {mode === 'chemistry' && (
          <g transform={`rotate(${angle})`}>
            <path
              d={`M 0 0 L ${-hydrogenX} ${hydrogenY}
                  M 0 0 L ${hydrogenX} ${hydrogenY}`}
              stroke="#a5b4fc"
              strokeWidth="18"
              strokeLinecap="round"
            />

            <circle r="46" fill={`url(#${id}-oxygen)`} />

            {[-1, 1].map((direction) => (
              <circle
                key={direction}
                cx={hydrogenX * direction}
                cy={hydrogenY}
                r="27"
                fill={`url(#${id}-hydrogen)`}
              />
            ))}

            {labels && (
              <g textAnchor="middle" fontSize="20" fontWeight="700">
                <text y="7" fill="#ffffff">
                  O
                </text>
                <text x={-hydrogenX} y={hydrogenY + 7} fill="#172033">
                  H
                </text>
                <text x={hydrogenX} y={hydrogenY + 7} fill="#172033">
                  H
                </text>
              </g>
            )}
          </g>
        )}

        {mode === 'engineering' && (
          <>
            <Gear x={-66} radius={75} teeth={20} angle={angle} fill={`url(#${id}-metal)`} />

            <Gear
              x={60}
              radius={45}
              teeth={12}
              angle={-(angle * 20) / 12 + 15}
              fill={`url(#${id}-metal)`}
            />

            {labels && (
              <g fill="#e2e8f0" fontSize="12" textAnchor="middle">
                <text x="-66" y="108">
                  {hi ? 'चालक गियर' : 'Driver gear'}
                </text>
                <text x="60" y="80">
                  {hi ? 'चालित गियर' : 'Driven gear'}
                </text>
              </g>
            )}
          </>
        )}
      </g>
    </svg>
  );
}
