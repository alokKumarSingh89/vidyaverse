import { useId } from 'react';

export type ArtworkKind =
  'geometry' | 'cube' | 'space' | 'anatomy' | 'chemistry' | 'language' | 'education';

const backgrounds: Record<ArtworkKind, string> = {
  geometry: '#f0edff',
  cube: '#eafbf5',
  space: '#edf5ff',
  anatomy: '#fff0f0',
  chemistry: '#eafbf5',
  language: '#fff5e6',
  education: '#eef2ff',
};

export function EducationalArtwork({ kind }: Readonly<{ kind: ArtworkKind }>) {
  const id = useId();

  const gridId = `${id}-grid`;
  const sphereId = `${id}-sphere`;
  const sunId = `${id}-sun`;
  const heartId = `${id}-heart`;

  return (
    <svg
      viewBox="0 0 320 190"
      className="vv-educational-artwork"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <pattern id={gridId} width="18" height="18" patternUnits="userSpaceOnUse">
          <path d="M18 0H0V18" fill="none" stroke="#dcd8f5" strokeWidth=".8" />
        </pattern>

        <radialGradient id={sphereId} cx=".3" cy=".25" r=".8">
          <stop stopColor="#ccfbf1" />
          <stop offset=".5" stopColor="#5eead4" />
          <stop offset="1" stopColor="#0f766e" />
        </radialGradient>

        <radialGradient id={sunId} cx=".3" cy=".3" r=".8">
          <stop stopColor="#fff7cc" />
          <stop offset=".6" stopColor="#fbbf24" />
          <stop offset="1" stopColor="#f59e0b" />
        </radialGradient>

        <linearGradient id={heartId} x2="1" y2="1">
          <stop stopColor="#fb7185" />
          <stop offset="1" stopColor="#be123c" />
        </linearGradient>
      </defs>

      <rect width="320" height="190" fill={backgrounds[kind]} />

      {kind === 'geometry' && (
        <>
          <rect width="320" height="190" fill={`url(#${gridId})`} />

          <path
            d="M55 149L151 44L265 149Z"
            fill="#c4b5fd"
            fillOpacity=".5"
            stroke="#4338ca"
            strokeWidth="3"
            strokeLinejoin="round"
          />

          <path d="M151 44V149" stroke="#0f766e" strokeWidth="2" strokeDasharray="5 4" />

          <path d="M151 136H164V149" fill="none" stroke="#0f766e" strokeWidth="2" />

          <circle cx="55" cy="149" r="5" fill="#4338ca" />
          <circle cx="151" cy="44" r="5" fill="#4338ca" />
          <circle cx="265" cy="149" r="5" fill="#4338ca" />

          <text x="163" y="103" fill="#0f766e" fontSize="13">
            h
          </text>

          <text x="160" y="170" fill="#4338ca" fontSize="13" textAnchor="middle">
            b
          </text>

          <rect x="219" y="17" width="84" height="27" rx="7" fill="#fff" />

          <text x="261" y="34" textAnchor="middle" fontSize="12" fill="#4338ca">
            A = ½bh
          </text>
        </>
      )}

      {kind === 'cube' && (
        <>
          <ellipse cx="158" cy="164" rx="125" ry="12" fill="#0f766e" opacity=".08" />

          <path d="M32 75L94 42L156 75L94 110Z" fill="#a5b4fc" />
          <path d="M32 75L94 110V163L32 128Z" fill="#6366f1" />
          <path d="M94 110L156 75V128L94 163Z" fill="#4338ca" />

          <circle cx="232" cy="121" r="43" fill={`url(#${sphereId})`} />

          <path d="M207 25L175 77Q207 95 239 77Z" fill="#f59e0b" />
          <ellipse cx="207" cy="77" rx="32" ry="8" fill="#d97706" />
        </>
      )}

      {kind === 'space' && (
        <>
          {[55, 85, 120, 146].map((radius) => (
            <ellipse
              key={radius}
              cx="158"
              cy="95"
              rx={radius}
              ry={radius * 0.36}
              transform="rotate(-18 158 95)"
              fill="none"
              stroke="#93b4dc"
              strokeWidth="1"
            />
          ))}

          <circle cx="158" cy="95" r="34" fill={`url(#${sunId})`} />

          <circle cx="82" cy="120" r="17" fill="#60a5fa" />
          <path d="M70 112L83 108L90 116L85 126L76 129Z" fill="#34d399" />

          <circle cx="212" cy="58" r="10" fill="#e58a66" />
          <circle cx="271" cy="82" r="22" fill="#fdba74" />

          <ellipse
            cx="271"
            cy="82"
            rx="36"
            ry="9"
            transform="rotate(-25 271 82)"
            fill="none"
            stroke="#b7793b"
            strokeWidth="4"
          />
        </>
      )}

      {kind === 'anatomy' && (
        <>
          <ellipse cx="160" cy="173" rx="67" ry="8" fill="#be123c" opacity=".08" />

          <path
            d="M141 64L133 27L153 22L166 66M177 64L190 23L210 33L195 79"
            stroke="#be123c"
            strokeWidth="13"
            strokeLinecap="round"
            fill="none"
          />

          <path
            d="M146 61C108 35 83 77 106 116C121 140 149 153 164 159C191 139 223 104 214 78C206 48 172 47 146 61Z"
            fill={`url(#${heartId})`}
          />

          <path
            d="M154 76Q181 104 163 142M158 101L129 86M175 110L195 91"
            stroke="#fda4af"
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
          />

          <path
            d="M29 91H53L61 73L70 109L81 91H94M226 91H242L250 73L259 109L270 91H291"
            stroke="#e88ca1"
            strokeWidth="2"
            fill="none"
          />
        </>
      )}

      {kind === 'chemistry' && (
        <>
          <path
            d="M85 30H128M96 30V88L61 146Q56 159 73 159H143Q157 159 151 145L116 88V30"
            fill="#fff"
            stroke="#0f766e"
            strokeWidth="3"
          />

          <path d="M82 114H131L151 146Q155 155 143 155H73Q61 155 67 145Z" fill="#5eead4" />

          <path
            d="M200 28H236M207 28V147Q218 170 229 147V28"
            fill="#fff"
            stroke="#4338ca"
            strokeWidth="3"
          />

          <path d="M209 89H227V146Q218 162 209 146Z" fill="#a5b4fc" />

          <circle cx="105" cy="104" r="5" fill="#0f766e" />
          <circle cx="220" cy="74" r="5" fill="#818cf8" />
        </>
      )}

      {(kind === 'language' || kind === 'education') && (
        <>
          <path
            d="M54 66Q107 42 160 76Q213 42 266 66V145Q213 122 160 157Q107 122 54 145Z"
            fill="#818cf8"
          />

          <path
            d="M65 56Q110 42 160 74Q210 42 255 56V134Q210 116 160 147Q110 116 65 134Z"
            fill="#fff"
          />

          <path
            d="M160 74V147M82 78L141 94M82 95L141 111M179 94L238 78M179 111L238 95"
            fill="none"
            stroke="#a5b4fc"
            strokeWidth="4"
            strokeLinecap="round"
          />

          <circle cx="160" cy="35" r="18" fill="#fbbf24" />
        </>
      )}
    </svg>
  );
}
