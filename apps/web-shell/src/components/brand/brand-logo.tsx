interface BrandLogoProps {
  showTagline?: boolean;
  locale?: 'en' | 'hi';
}

export function BrandLogo({
  showTagline = true,
  locale = 'en',
}: Readonly<BrandLogoProps>) {
  return (
    <span className="inline-flex min-w-0 items-center gap-3">
      <svg
        viewBox="0 0 64 64"
        className="size-12 shrink-0"
        aria-hidden="true"
        focusable="false"
      >
        <path
          d="M12 16Q22 12 32 23Q42 12 52 16V45Q42 41 32 51Q22 41 12 45Z"
          fill="var(--vv-primary-soft)"
          stroke="var(--vv-primary)"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          d="M32 23V51"
          stroke="var(--vv-primary)"
          strokeWidth="2.4"
        />
        <ellipse
          cx="32"
          cy="32"
          rx="31"
          ry="10"
          transform="rotate(-32 32 32)"
          fill="none"
          stroke="var(--vv-accent)"
          strokeWidth="2.4"
        />
        <path
          d="M54 5L56 11L62 13L56 15L54 21L52 15L46 13L52 11Z"
          fill="var(--vv-accent)"
        />
      </svg>

      <span className="flex min-w-0 flex-col">
        <span className="text-xl leading-tight font-bold tracking-tight text-heading">
          Vidya<span className="text-primary">Verse</span>
        </span>

        {showTagline && (
          <span lang={locale} className="mt-1 text-xs leading-relaxed text-muted">
            {locale === 'hi'
              ? 'खोजें। जानें। समझें।'
              : 'Discover. Explore. Understand.'}
          </span>
        )}
      </span>
    </span>
  );
}
