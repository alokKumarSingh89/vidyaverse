import { EducationalArtwork } from './educational-artwork';

const backgrounds: Record<string, string> = {
  early: '#fff4e4',
  primary: '#eafbf5',
  middle: '#f0edff',
  secondary: '#edf5ff',
  'senior-secondary': '#eafbf5',
  degree: '#eef2ff',
  masters: '#fff4e4',
};

export function EducationStageArtwork({ stage }: Readonly<{ stage: string }>) {
  if (stage === 'middle') {
    return <EducationalArtwork kind="geometry" />;
  }

  if (stage === 'senior-secondary') {
    return <EducationalArtwork kind="chemistry" />;
  }

  return (
    <svg
      viewBox="0 0 320 190"
      className="vv-educational-artwork"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="320" height="190" fill={backgrounds[stage] ?? '#eef2ff'} />
      <ellipse cx="160" cy="165" rx="115" ry="10" fill="#172033" opacity=".05" />

      {stage === 'early' && (
        <>
          <rect x="38" y="81" width="72" height="72" rx="12" fill="#fbbf24" />
          <rect x="119" y="54" width="72" height="99" rx="12" fill="#818cf8" />
          <rect x="200" y="96" width="72" height="57" rx="12" fill="#5eead4" />
          <g fontSize="38" fontWeight="700" textAnchor="middle">
            <text x="74" y="128" fill="#92400e">
              A
            </text>
            <text x="155" y="114" fill="#ffffff">
              B
            </text>
            <text x="236" y="137" fill="#115e59">
              3
            </text>
          </g>
          <circle cx="236" cy="47" r="22" fill="#fdba74" />
          <path d="M65 28L70 40L83 45L70 50L65 63L60 50L47 45L60 40Z" fill="#f59e0b" />
        </>
      )}

      {stage === 'primary' && (
        <>
          <path
            d="M42 57Q101 35 160 70Q219 35 278 57V150Q219 126 160 165Q101 126 42 150Z"
            fill="#0f766e"
          />
          <path
            d="M53 45Q106 29 160 65Q214 29 267 45V137Q214 117 160 152Q106 117 53 137Z"
            fill="#ffffff"
          />
          <path
            d="M160 65V152M73 65L139 85M73 85L139 105M181 85L247 65M181 105L247 85"
            stroke="#99d5c7"
            strokeWidth="5"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="263" cy="27" r="15" fill="#fbbf24" />
        </>
      )}

      {stage === 'secondary' && (
        <>
          {[0, 60, 120].map((angle) => (
            <ellipse
              key={angle}
              cx="160"
              cy="94"
              rx="105"
              ry="36"
              transform={`rotate(${angle} 160 94)`}
              fill="none"
              stroke="#6366f1"
              strokeWidth="2.5"
            />
          ))}
          <circle cx="160" cy="94" r="22" fill="#4338ca" />
          <circle cx="265" cy="94" r="10" fill="#f59e0b" />
          <circle cx="107" cy="18" r="10" fill="#14b8a6" />
          <circle cx="107" cy="170" r="10" fill="#818cf8" />
        </>
      )}

      {stage === 'degree' && (
        <>
          <rect x="65" y="125" width="190" height="25" rx="5" fill="#818cf8" />
          <rect x="80" y="101" width="160" height="24" rx="5" fill="#ffffff" stroke="#c7d2fe" />
          <path d="M97 65V99Q160 129 223 99V65Z" fill="#4338ca" />
          <path d="M36 55L160 14L284 55L160 96Z" fill="#6366f1" />
          <path d="M160 55L262 69V115" fill="none" stroke="#f59e0b" strokeWidth="4" />
          <circle cx="262" cy="120" r="7" fill="#f59e0b" />
        </>
      )}

      {stage === 'masters' && (
        <>
          <rect x="37" y="29" width="246" height="130" rx="13" fill="#ffffff" stroke="#e2e8f0" />
          <path d="M58 48V136H263" stroke="#cbd5e1" strokeWidth="2" fill="none" />
          <rect x="76" y="104" width="27" height="32" rx="4" fill="#c4b5fd" />
          <rect x="115" y="83" width="27" height="53" rx="4" fill="#a5b4fc" />
          <rect x="154" y="65" width="27" height="71" rx="4" fill="#818cf8" />
          <rect x="193" y="44" width="27" height="92" rx="4" fill="#4338ca" />
          <path d="M89 88L128 67L167 48L206 27" stroke="#0f766e" strokeWidth="3" fill="none" />
          <circle cx="206" cy="27" r="6" fill="#0f766e" />
          <circle cx="259" cy="52" r="11" fill="#fbbf24" />
        </>
      )}

      {!Object.hasOwn(backgrounds, stage) && (
        <path
          d="M65 60Q110 40 160 70Q210 40 255 60V140Q210 120 160 150Q110 120 65 140Z"
          fill="#ffffff"
          stroke="#818cf8"
          strokeWidth="3"
        />
      )}
    </svg>
  );
}
