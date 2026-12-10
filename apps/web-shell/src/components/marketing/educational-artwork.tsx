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
  return (
    <svg
      viewBox="0 0 320 190"
      className="vv-educational-artwork"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="320" height="190" rx="20" fill={backgrounds[kind]} />

      <ellipse cx="160" cy="165" rx="105" ry="10" fill="#172033" opacity=".06" />

      {(kind === 'geometry' || kind === 'cube') && (
        <>
          <polygon points="65,75 121,43 177,75 121,107" fill="#a5b4fc" />
          <polygon points="65,75 121,107 121,156 65,124" fill="#6366f1" />
          <polygon points="121,107 177,75 177,124 121,156" fill="#818cf8" />
          <circle cx="230" cy="115" r="39" fill="#5eead4" />
          <ellipse cx="218" cy="101" rx="15" ry="10" fill="#ccfbf1" />
          <polygon points="210,22 250,68 174,68" fill="#fbbf24" />
        </>
      )}

      {kind === 'space' && (
        <>
          <ellipse
            cx="160"
            cy="95"
            rx="130"
            ry="48"
            transform="rotate(-18 160 95)"
            fill="none"
            stroke="#93c5fd"
            strokeWidth="2"
          />
          <circle cx="159" cy="94" r="44" fill="#fbbf24" />
          <circle cx="145" cy="79" r="20" fill="#fde68a" />
          <circle cx="58" cy="117" r="17" fill="#60a5fa" />
          <path d="M45 110L58 103L66 111L60 123L48 125Z" fill="#34d399" />
          <circle cx="263" cy="62" r="24" fill="#fdba74" />
          <ellipse
            cx="263"
            cy="62"
            rx="39"
            ry="10"
            transform="rotate(-25 263 62)"
            fill="none"
            stroke="#b45309"
            strokeWidth="4"
          />
        </>
      )}

      {kind === 'anatomy' && (
        <>
          <path
            d="M149 70C115 34 76 76 103 119C119 143 145 156 160 168C190 145 223 111 214 81C206 53 174 50 149 70Z"
            fill="#e85d75"
          />
          <path
            d="M149 70L141 33L158 26L173 68M179 68L189 29L207 37L196 80"
            fill="none"
            stroke="#be123c"
            strokeWidth="14"
            strokeLinecap="round"
          />
          <path
            d="M155 83Q177 107 160 143M155 109L130 96M169 116L192 98"
            stroke="#fecaca"
            strokeWidth="4"
            fill="none"
          />
        </>
      )}

      {kind === 'chemistry' && (
        <>
          <path
            d="M85 30H128M96 30V88L61 146Q56 159 73 159H143Q157 159 151 145L116 88V30"
            fill="#ffffff"
            stroke="#0f766e"
            strokeWidth="3"
          />
          <path d="M82 114H131L151 146Q155 155 143 155H73Q61 155 67 145Z" fill="#5eead4" />
          <path
            d="M200 28H236M207 28V147Q218 170 229 147V28"
            fill="#ffffff"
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
            fill="#ffffff"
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
