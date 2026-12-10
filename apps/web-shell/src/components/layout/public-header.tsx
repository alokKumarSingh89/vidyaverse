'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';

import { BrandLogo } from '@/components/brand/brand-logo';
import { getPublicMessages, isLocale, type Locale } from '@/lib/i18n/public-messages';

interface PublicHeaderProps {
  locale?: Locale;
  onLocaleChange?: (locale: Locale) => void;
}

export function PublicHeader({ locale = 'en', onLocaleChange }: Readonly<PublicHeaderProps>) {
  const [open, setOpen] = useState(false);
  const messages = getPublicMessages(locale);
  const hi = locale === 'hi';

  const links = [
    [messages.explore, '/#explore'],
    [messages.howItWorks, '/#how-it-works'],
    [messages.forParents, '/#parents'],
    [messages.login, '/login'],
  ];

  function renderLinks() {
    return links.map(([label, href]) => (
      <Link
        key={href}
        href={href}
        onClick={() => setOpen(false)}
        className="py-3 text-base font-medium hover:text-primary"
      >
        {label}
      </Link>
    ));
  }

  return (
    <header className="vv-premium-header sticky top-0 z-50 border-b border-slate-200 bg-white">
      <div className="vv-marketing-container flex min-h-20 flex-wrap items-center justify-between gap-3 py-3">
        <Link href="/" aria-label="VidyaVerse home">
          <BrandLogo showTagline={false} locale={locale} />
        </Link>

        <nav
          aria-label={hi ? 'मुख्य नेविगेशन' : 'Main navigation'}
          className="hidden items-center gap-8 xl:flex"
        >
          {renderLinks()}
        </nav>

        <div className="flex items-center gap-2">
          {onLocaleChange && (
            <select
              aria-label={messages.language}
              value={locale}
              onChange={(event) => {
                if (isLocale(event.target.value)) {
                  onLocaleChange(event.target.value);
                }
              }}
              className="min-h-11 rounded-lg border border-slate-200 bg-white px-2"
            >
              <option value="en">EN</option>
              <option value="hi">हिंदी</option>
            </select>
          )}

          <Link
            href="/register"
            className="hidden rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white sm:inline-flex"
          >
            {messages.getStarted}
          </Link>

          <button
            type="button"
            aria-label={hi ? 'मेनू' : 'Toggle menu'}
            aria-expanded={open}
            aria-controls="mobile-nav"
            onClick={() => setOpen((value) => !value)}
            className="grid min-h-11 min-w-11 place-items-center rounded-lg xl:hidden"
          >
            {open ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
          </button>
        </div>

        <nav
          id="mobile-nav"
          hidden={!open}
          aria-label={hi ? 'मोबाइल नेविगेशन' : 'Mobile navigation'}
          className="w-full xl:hidden"
        >
          <div className="flex flex-col border-t border-slate-200 pt-3">
            {renderLinks()}

            <Link
              href="/register"
              onClick={() => setOpen(false)}
              className="rounded-xl bg-primary px-5 py-3 text-center font-semibold text-white"
            >
              {messages.getStarted}
            </Link>
          </div>
        </nav>
      </div>
    </header>
  );
}
