export function SubjectAnimation({
  subject,
}: Readonly<{ subject: string }>) {
  const language = ['english', 'hindi', 'history'].includes(subject);

  const science = [
    'physics',
    'chemistry',
    'biology',
    'science',
  ].includes(subject);

  const technology = [
    'computer-science',
    'engineering',
  ].includes(subject);

  return (
    <svg
      viewBox="0 0 240 150"
      className="vv-subject-animation"
      aria-hidden="true"
      focusable="false"
    >
      {subject === 'math' ? (
        <g>
          {Array.from({ length: 7 }, (_, index) => (
            <path
              key={index}
              d={
                'M' + (30 + index * 30) + ' 15 V135'
              }
              stroke="#c7d2fe"
              strokeOpacity=".2"
            />
          ))}

          <polygon
            points="45,120 195,120 120,22"
            fill="#818cf8"
            fillOpacity=".2"
            stroke="#ffffff"
            strokeWidth="2"
          />

          <path
            d="M120 22 V120"
            stroke="#5eead4"
            strokeWidth="2"
            strokeDasharray="5 5"
            className="vv-subject-dashed"
          />

          {[[45, 120], [195, 120], [120, 22]].map(
            ([x, y]) => (
              <circle
                key={x + ':' + y}
                cx={x}
                cy={y}
                r="5"
                fill="#5eead4"
                stroke="#ffffff"
              />
            ),
          )}

          <text
            x="120"
            y="140"
            textAnchor="middle"
            fontSize="12"
            fill="#ffffff"
          >
            A = ½bh
          </text>
        </g>
      ) : language ? (
        <g>
          <path
            d="M120 45 Q75 15 35 40 V115
               Q75 95 120 125
               Q165 95 205 115 V40
               Q165 15 120 45Z"
            fill="#818cf8"
            fillOpacity=".25"
            stroke="#ffffff"
            strokeWidth="2"
          />

          <path
            d="M120 45 V125"
            stroke="#ffffff"
            strokeWidth="2"
          />

          {[0, 1, 2, 3].map((index) => (
            <g key={index}>
              <path
                d={
                  'M49 ' + (51 + index * 13) +
                  ' Q76 ' + (42 + index * 13) +
                  ' 106 ' + (60 + index * 13)
                }
                fill="none"
                stroke="#c7d2fe"
                strokeWidth="2"
                className="vv-subject-dashed"
                strokeDasharray="8 4"
              />

              <path
                d={
                  'M134 ' + (60 + index * 13) +
                  ' Q164 ' + (42 + index * 13) +
                  ' 191 ' + (51 + index * 13)
                }
                fill="none"
                stroke="#5eead4"
                strokeWidth="2"
              />
            </g>
          ))}
        </g>
      ) : science ? (
        <g>
          {[0, 60, 120].map((angle) => (
            <ellipse
              key={angle}
              cx="120"
              cy="75"
              rx="82"
              ry="29"
              transform={
                'rotate(' + angle + ' 120 75)'
              }
              stroke="#c7d2fe"
              strokeWidth="1.5"
              fill="none"
            />
          ))}

          <g className="vv-subject-atom">
            <circle cx="120" cy="75" r="17" fill="#818cf8" />
            <circle cx="112" cy="70" r="7" fill="#5eead4" />
            <circle cx="128" cy="79" r="7" fill="#c7d2fe" />
          </g>

          {[0, 60, 120].map((angle) => (
            <g
              key={angle}
              transform={'rotate(' + angle + ' 120 75)'}
            >
              <circle
                cx="202"
                cy="75"
                r="5"
                fill="#5eead4"
                className="vv-subject-pulse"
              />
            </g>
          ))}
        </g>
      ) : technology ? (
        <g>
          {[
            [40, 35],
            [200, 35],
            [40, 115],
            [200, 115],
          ].map(([x, y]) => (
            <g key={x + ':' + y}>
              <path
                d={
                  'M' + x + ' ' + y +
                  ' L120 75'
                }
                stroke="#5eead4"
                strokeWidth="2"
                strokeDasharray="6 5"
                className="vv-subject-dashed"
              />

              <rect
                x={x - 15}
                y={y - 15}
                width="30"
                height="30"
                rx="7"
                fill="#4338ca"
                stroke="#c7d2fe"
              />
            </g>
          ))}

          <rect
            x="91"
            y="46"
            width="58"
            height="58"
            rx="12"
            fill="#4338ca"
            stroke="#ffffff"
            strokeWidth="2"
          />

          <path
            d="M112 62 L101 75 L112 88
               M128 62 L139 75 L128 88"
            fill="none"
            stroke="#ffffff"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      ) : (
        <g>
          <path
            d="M30 20 V125 H215"
            fill="none"
            stroke="#c7d2fe"
            strokeWidth="2"
          />

          {[30, 52, 45, 80, 105].map((height, index) => (
            <rect
              key={index}
              x={48 + index * 33}
              y={125 - height}
              width="22"
              height={height}
              rx="4"
              fill={index % 2 ? '#5eead4' : '#818cf8'}
              className="vv-subject-data-bar"
              style={{
                animationDelay: index * 0.15 + 's',
              }}
            />
          ))}
        </g>
      )}
    </svg>
  );
}
