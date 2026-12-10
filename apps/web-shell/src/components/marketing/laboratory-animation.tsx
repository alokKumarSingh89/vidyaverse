import { useId } from 'react';

export type LaboratoryKind =
  | 'geometry'
  | 'cube'
  | 'space'
  | 'anatomy';

export function LaboratoryAnimation({
  kind,
}: Readonly<{ kind: LaboratoryKind }>) {
  const id = useId();

  return (
    <svg
      viewBox="0 0 200 120"
      className="vv-laboratory-animation"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient
          id={id}
          x1="0"
          y1="0"
          x2="1"
          y2="1"
        >
          <stop offset="0%" stopColor="#a5b4fc" />
          <stop offset="100%" stopColor="#2dd4bf" />
        </linearGradient>
      </defs>

      {kind === 'geometry' && (
        <g className="vv-laboratory-geometry">
          <polygon
            points="35,98 165,98 100,18"
            fill="#818cf8"
            fillOpacity=".18"
            stroke="white"
            strokeWidth="1.8"
          />

          <path
            d="M100 18 V98"
            stroke="#5eead4"
            strokeWidth="1.8"
            strokeDasharray="5 4"
            className="vv-laboratory-dashed"
          />

          <path
            d="M35 108 H165"
            stroke="white"
            strokeWidth="1"
          />

          <path
            d="M100 87 H111 V98"
            fill="none"
            stroke="#5eead4"
          />

          {[[35, 98], [165, 98], [100, 18]].map(
            ([x, y]) => (
              <circle
                key={x + ':' + y}
                cx={x}
                cy={y}
                r="4"
                fill="#5eead4"
                stroke="white"
              />
            ),
          )}

          <text
            x="100"
            y="118"
            textAnchor="middle"
            fill="white"
            fontSize="10"
          >
            b
          </text>

          <text
            x="109"
            y="60"
            fill="#99f6e4"
            fontSize="11"
          >
            h
          </text>
        </g>
      )}

      {kind === 'cube' && (
        <g className="vv-laboratory-cube">
          <polygon
            points="48,38 100,12 152,38 100,65"
            fill={'url(#' + id + ')'}
            fillOpacity=".7"
            stroke="white"
            strokeWidth="1.4"
          />

          <polygon
            points="48,38 100,65 100,115 48,88"
            fill="#4338ca"
            fillOpacity=".75"
            stroke="white"
            strokeWidth="1.4"
          />

          <polygon
            points="100,65 152,38 152,88 100,115"
            fill="#6366f1"
            fillOpacity=".75"
            stroke="white"
            strokeWidth="1.4"
          />

          {[
            [48, 38],
            [100, 12],
            [152, 38],
            [100, 65],
            [48, 88],
            [152, 88],
            [100, 115],
          ].map(([x, y]) => (
            <circle
              key={x + ':' + y}
              cx={x}
              cy={y}
              r="3.5"
              fill="#5eead4"
              stroke="white"
            />
          ))}
        </g>
      )}

      {kind === 'space' && (
        <g>
          {[24, 43, 65, 85].map((radius) => (
            <ellipse
              key={radius}
              cx="100"
              cy="60"
              rx={radius}
              ry={radius * 0.52}
              fill="none"
              stroke="#c7d2fe"
              strokeOpacity=".65"
              strokeWidth="1"
            />
          ))}

          <circle
            cx="100"
            cy="60"
            r="13"
            fill="#fbbf24"
            className="vv-laboratory-sun"
          />

          {[24, 43, 65, 85].map((radius, index) => (
            <g
              key={radius}
              className="vv-laboratory-orbit"
              style={{
                animationDuration: 6 + index * 4 + 's',
                animationDelay: -index * 2 + 's',
              }}
            >
              <circle
                cx={100 + radius}
                cy="60"
                r={index === 2 ? 7 : 4}
                fill={
                  index === 2
                    ? '#60a5fa'
                    : '#c7d2fe'
                }
              />
            </g>
          ))}
        </g>
      )}

      {kind === 'anatomy' && (
        <g className="vv-laboratory-heart">
          <path
            d="M100 98
               C80 84 47 63 47 40
               C47 12 83 8 100 35
               C117 8 153 12 153 40
               C153 63 120 84 100 98Z"
            fill="#fb7185"
            fillOpacity=".25"
            stroke="#fecdd3"
            strokeWidth="2"
          />

          <path
            d="M35 60 H73 L85 42 L98 82
               L112 35 L126 60 H165"
            fill="none"
            stroke="#ffffff"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}
    </svg>
  );
}
