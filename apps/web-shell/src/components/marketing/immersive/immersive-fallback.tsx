'use client';

import { useId } from 'react';

import type {
  ImmersiveLocale,
  StationId,
} from '@/lib/public/immersive/stations';

export function ImmersiveFallback({
  station,
  locale,
  playing,
}: Readonly<{
  station: StationId;
  locale: ImmersiveLocale;
  playing: boolean;
}>) {
  const id = useId();
  const hi = locale === 'hi';

  function opacity(value: StationId) {
    return station === 'overview' ||
      station === value
      ? 1
      : 0.35;
  }

  return (
    <div
      className="vv-immersive-fallback"
      data-playing={playing}
    >
      <svg
        viewBox="0 0 640 360"
        role="img"
        aria-label={
          hi
            ? 'तीन शिक्षण केंद्रों वाला आभासी कक्ष'
            : 'Virtual discovery room with three educational stations'
        }
      >
        <defs>
          <linearGradient
            id={id + '-floor'}
            x1="0"
            y1="0"
            x2="1"
            y2="1"
          >
            <stop stopColor="#64748b" />
            <stop
              offset="1"
              stopColor="#334155"
            />
          </linearGradient>

          <radialGradient id={id + '-sun'}>
            <stop stopColor="#fef3c7" />

            <stop
              offset="1"
              stopColor="#f59e0b"
            />
          </radialGradient>
        </defs>

        <path
          d="M35 130 L320 40 L605 130 L605 240 L320 340 L35 240 Z"
          fill={'url(#' + id + '-floor)'}
        />

        <path
          d="M35 130 L320 40 L320 150 L35 240 Z"
          fill="#243650"
        />

        <path
          d="M320 40 L605 130 L605 240 L320 150 Z"
          fill="#334a65"
        />

        {Array.from(
          { length: 9 },
          (_, index) => {
            const ratio = index / 8;

            return (
              <g
                key={index}
                stroke="#94a3b8"
                strokeWidth={0.6}
                opacity={0.35}
              >
                <path
                  d={
                    'M' +
                    (35 + 285 * ratio) +
                    ' ' +
                    (240 - 90 * ratio) +
                    ' L' +
                    (320 + 285 * ratio) +
                    ' ' +
                    (340 - 100 * ratio)
                  }
                />

                <path
                  d={
                    'M' +
                    (35 + 285 * ratio) +
                    ' ' +
                    (240 + 100 * ratio) +
                    ' L' +
                    (320 + 285 * ratio) +
                    ' ' +
                    (150 + 90 * ratio)
                  }
                />
              </g>
            );
          },
        )}

        <g
          transform="translate(155 200)"
          opacity={opacity('space')}
        >
          <ellipse
            cy={12}
            rx={76}
            ry={26}
            fill="#1e293b"
          />

          <ellipse
            rx={76}
            ry={26}
            fill="#64748b"
            stroke="#818cf8"
            strokeWidth={2}
          />

          <ellipse
            cy={-56}
            rx={56}
            ry={20}
            fill="none"
            stroke="#94a3b8"
            transform="rotate(-12)"
          />

          <circle
            cy={-56}
            r={24}
            fill={'url(#' + id + '-sun)'}
          />

          <circle
            className="vv-immersive-fallback-planet"
            cx={48}
            cy={-56}
            r={10}
            fill="#38bdf8"
          />

          <text
            y={48}
            textAnchor="middle"
            fill="#e2e8f0"
            fontSize={12}
          >
            {hi ? 'अंतरिक्ष' : 'SPACE'}
          </text>
        </g>

        <g
          transform="translate(320 270)"
          opacity={opacity('science')}
        >
          <ellipse
            cy={12}
            rx={76}
            ry={26}
            fill="#1e293b"
          />

          <ellipse
            rx={76}
            ry={26}
            fill="#64748b"
            stroke="#2dd4bf"
            strokeWidth={2}
          />

          <path
            d="M-37 -48 L0 -77 L37 -48"
            stroke="#cbd5e1"
            strokeWidth={10}
            fill="none"
          />

          <circle
            cy={-77}
            r={25}
            fill="#ef4444"
          />

          <circle
            cx={-37}
            cy={-48}
            r={15}
            fill="#f8fafc"
          />

          <circle
            cx={37}
            cy={-48}
            r={15}
            fill="#f8fafc"
          />

          <text
            y={48}
            textAnchor="middle"
            fill="#e2e8f0"
            fontSize={12}
          >
            {hi ? 'विज्ञान' : 'SCIENCE'}
          </text>
        </g>

        <g
          transform="translate(485 200)"
          opacity={opacity('engineering')}
        >
          <ellipse
            cy={12}
            rx={76}
            ry={26}
            fill="#1e293b"
          />

          <ellipse
            rx={76}
            ry={26}
            fill="#64748b"
            stroke="#fbbf24"
            strokeWidth={2}
          />

          {[
            {
              x: -25,
              radius: 30,
              teeth: 20,
              color: '#fbbf24',
            },
            {
              x: 27,
              radius: 18,
              teeth: 12,
              color: '#cbd5e1',
            },
          ].map((gear, index) => (
            <g
              key={index}
              transform={
                'translate(' +
                gear.x +
                ' -58)'
              }
            >
              <g
                className={
                  index === 0
                    ? 'vv-immersive-fallback-gear'
                    : 'vv-immersive-fallback-gear-reverse'
                }
                fill={gear.color}
              >
                <circle r={gear.radius} />

                {Array.from(
                  { length: gear.teeth },
                  (_, tooth) => (
                    <rect
                      key={tooth}
                      x={-3}
                      y={-gear.radius - 4}
                      width={6}
                      height={9}
                      rx={1}
                      transform={
                        'rotate(' +
                        tooth * 360 / gear.teeth +
                        ')'
                      }
                    />
                  ),
                )}

                <circle
                  r={gear.radius * 0.28}
                  fill="#334155"
                />
              </g>
            </g>
          ))}

          <text
            y={48}
            textAnchor="middle"
            fill="#e2e8f0"
            fontSize={12}
          >
            {hi
              ? 'अभियांत्रिकी'
              : 'ENGINEERING'}
          </text>
        </g>
      </svg>
    </div>
  );
}
