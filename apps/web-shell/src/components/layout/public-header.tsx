'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';

import { ArrowRight, ChevronDown, Globe2, Lightbulb, Menu, Shapes, X } from 'lucide-react';

import { BrandLogo } from '@/components/brand/brand-logo';
import { getPublicMessages, isLocale, type Locale } from '@/lib/i18n/public-messages';

interface PublicHeaderProps {
  locale?: Locale;
  onLocaleChange?: (locale: Locale) => void;
}

export function PublicHeader({ locale = 'en', onLocaleChange }: Readonly<PublicHeaderProps>) {
  const [open, setOpen] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);

  const exploreRef = useRef<HTMLDivElement>(null);
  const exploreButtonRef = useRef<HTMLButtonElement>(null);
  const mobileButtonRef = useRef<HTMLButtonElement>(null);

  const exploreId = useId();

  const messages = getPublicMessages(locale);
  const hi = locale === 'hi';

  const links = [
    [messages.explore, '/#explore'],
    [messages.howItWorks, '/#how-it-works'],
    [messages.forParents, '/#parents'],
    [messages.login, '/login'],
  ];

  function closeMenus() {
    setOpen(false);
    setExploreOpen(false);
  }

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !exploreRef.current?.contains(event.target)) {
        setExploreOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;

      if (exploreOpen) {
        setExploreOpen(false);
        exploreButtonRef.current?.focus();
      }

      if (open) {
        setOpen(false);
        mobileButtonRef.current?.focus();
      }
    }

    document.addEventListener('pointerdown', handlePointerDown);

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);

      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [exploreOpen, open]);

  function renderLanguageSelector() {
    if (!onLocaleChange) return null;

    return (
      <div className="vv-header-language">
        <Globe2 size={18} aria-hidden="true" />

        <select
          aria-label={messages.language}
          value={locale}
          onChange={(event) => {
            if (isLocale(event.target.value)) {
              onLocaleChange(event.target.value);
            }
          }}
        >
          <option value="en">EN</option>
          <option value="hi">हिंदी</option>
        </select>

        <ChevronDown size={13} aria-hidden="true" className="vv-header-language-chevron" />
      </div>
    );
  }

  return (
    <header lang={locale} className="vv-premium-header sticky top-0 z-50">
      <div className="vv-marketing-container vv-header-inner">
        <Link
          href="/"
          aria-label="VidyaVerse home"
          className="vv-header-brand"
          onClick={closeMenus}
        >
          <BrandLogo showTagline={false} locale={locale} />
        </Link>

        <nav aria-label={hi ? 'मुख्य नेविगेशन' : 'Main navigation'} className="vv-header-desktop-nav">
          <div ref={exploreRef} className="vv-header-explore">
            <button
              ref={exploreButtonRef}
              type="button"
              className="vv-header-nav-link"
              aria-expanded={exploreOpen}
              aria-controls={exploreId}
              onClick={() => {
                setExploreOpen((value) => !value);
              }}
            >
              {messages.explore}

              <ChevronDown
                size={15}
                aria-hidden="true"
                className={exploreOpen ? 'vv-header-chevron is-open' : 'vv-header-chevron'}
              />
            </button>

            <div id={exploreId} hidden={!exploreOpen} className="vv-header-dropdown">
              <Link href="/#explore" onClick={closeMenus} className="vv-header-dropdown-link">
                <span className="vv-header-dropdown-icon">
                  <Shapes size={23} aria-hidden="true" />
                </span>

                <span>
                  <strong>{hi ? 'इंटरैक्टिव लर्निंग' : 'Interactive learning'}</strong>

                  <small>{hi ? 'सीखने के अनुभव खोजें' : 'Discover learning experiences'}</small>
                </span>
              </Link>

              <Link href="/#how-it-works" onClick={closeMenus} className="vv-header-dropdown-link">
                <span className="vv-header-dropdown-icon vv-header-dropdown-icon-teal">
                  <Lightbulb size={23} aria-hidden="true" />
                </span>

                <span>
                  <strong>{messages.howItWorks}</strong>

                  <small>{hi ? 'हमारी सीखने की पद्धति' : 'Discover our learning approach'}</small>
                </span>
              </Link>
            </div>
          </div>

          <Link href="/#how-it-works" className="vv-header-nav-link" onClick={closeMenus}>
            {messages.howItWorks}
          </Link>

          <Link href="/#parents" className="vv-header-nav-link" onClick={closeMenus}>
            {messages.forParents}
          </Link>
        </nav>

        <div className="vv-header-actions">
          <div className="vv-header-desktop-language">{renderLanguageSelector()}</div>

          <span className="vv-header-action-divider" aria-hidden="true" />

          <Link href="/login" className="vv-header-login" onClick={closeMenus}>
            {messages.login}
          </Link>

          <Link href="/register" className="vv-header-cta" onClick={closeMenus}>
            {messages.getStarted}

            <ArrowRight size={17} aria-hidden="true" />
          </Link>

          <button
            ref={mobileButtonRef}
            type="button"
            aria-label={hi ? 'मेनू' : 'Toggle menu'}
            aria-expanded={open}
            aria-controls="mobile-nav"
            className="vv-header-mobile-toggle"
            onClick={() => {
              setOpen((value) => !value);
              setExploreOpen(false);
            }}
          >
            {open ? <X size={23} aria-hidden="true" /> : <Menu size={23} aria-hidden="true" />}
          </button>
        </div>

        <nav
          id="mobile-nav"
          hidden={!open}
          aria-label={hi ? 'मोबाइल नेविगेशन' : 'Mobile navigation'}
          className="vv-header-mobile-nav"
        >
          {links.map(([label, href]) => (
            <Link key={href} href={href} onClick={closeMenus} className="vv-header-mobile-link">
              {label}

              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          ))}

          {onLocaleChange && (
            <div className="vv-header-mobile-language">
              <span>{messages.language}</span>
              {renderLanguageSelector()}
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
