'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  Globe2,
  GraduationCap,
  Menu,
  Orbit,
  Shapes,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useSafeReducedMotion } from '@/hooks/use-safe-reduced-motion';

import { BrandLogo } from '@/components/brand/brand-logo';
import {
  getPublicMessages,
  isLocale,
  type Locale,
} from '@/lib/i18n/public-messages';

interface PublicHeaderProps {
  locale?: Locale;
  onLocaleChange?: (locale: Locale) => void;
}

const discoveries = [
  {
    id: 'laboratories',
    icon: Shapes,
    href: '/#explore',
    color: 'indigo',
    en: {
      title: 'Interactive laboratories',
      description: 'Experiment with real concepts',
    },
    hi: {
      title: 'इंटरैक्टिव प्रयोगशालाएँ',
      description: 'वास्तविक अवधारणाओं के साथ प्रयोग करें',
    },
  },
  {
    id: 'visual-learning',
    icon: Orbit,
    href: '/#how-it-works',
    color: 'teal',
    en: {
      title: 'Visual exploration',
      description: 'Discover how things work',
    },
    hi: {
      title: 'दृश्य अन्वेषण',
      description: 'जानें कि चीजें कैसे काम करती हैं',
    },
  },
  {
    id: 'pathways',
    icon: GraduationCap,
    href: '/#education-levels',
    color: 'amber',
    en: {
      title: 'Learning pathways',
      description: 'From school to higher education',
    },
    hi: {
      title: 'शिक्षा के स्तर',
      description: 'विद्यालय से उच्च शिक्षा तक',
    },
  },
  {
    id: 'subjects',
    icon: BookOpen,
    href: '/#subjects',
    color: 'violet',
    en: {
      title: 'Discover subjects',
      description: 'Find your next discovery',
    },
    hi: {
      title: 'विषय खोजें',
      description: 'अपनी अगली खोज शुरू करें',
    },
  },
] as const;

function DiscoveryGraphic() {
  return (
    <svg
      viewBox="0 0 160 140"
      className="vv-nav-discovery-graphic"
      aria-hidden="true"
    >
      <circle
        cx="80"
        cy="70"
        r="52"
        fill="none"
        stroke="#334155"
        strokeDasharray="3 7"
      />

      <circle
        cx="80"
        cy="70"
        r="23"
        fill="#4338ca"
        stroke="#a5b4fc"
        strokeWidth="2"
      />

      <circle
        cx="73"
        cy="63"
        r="8"
        fill="#818cf8"
        opacity=".7"
      />

      <g className="vv-nav-orbit vv-nav-orbit-one">
        <ellipse
          cx="80"
          cy="70"
          rx="65"
          ry="25"
          fill="none"
          stroke="#818cf8"
          strokeWidth="1.5"
        />
        <circle cx="145" cy="70" r="7" fill="#2dd4bf" />
      </g>

      <g className="vv-nav-orbit vv-nav-orbit-two">
        <ellipse
          cx="80"
          cy="70"
          rx="60"
          ry="22"
          fill="none"
          stroke="#2dd4bf"
          strokeWidth="1.5"
        />
        <circle cx="20" cy="70" r="5" fill="#fbbf24" />
      </g>
    </svg>
  );
}

export function PublicHeader({
  locale = 'en',
  onLocaleChange,
}: Readonly<PublicHeaderProps>) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const reduced = useSafeReducedMotion();

  const headerRef = useRef<HTMLElement>(null);
  const exploreButtonRef = useRef<HTMLButtonElement>(null);
  const mobileButtonRef = useRef<HTMLButtonElement>(null);

  const exploreId = useId();
  const mobileId = useId();

  const messages = getPublicMessages(locale);
  const hi = locale === 'hi';

  const transition = {
    duration: reduced ? 0 : 0.2,
  };

  function closeMenus() {
    setExploreOpen(false);
    setMobileOpen(false);
  }

  useEffect(() => {
    function handleScroll() {
      setScrolled(window.scrollY > 12);
    }

    function handlePointer(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !headerRef.current?.contains(event.target)
      ) {
        setExploreOpen(false);
        setMobileOpen(false);
      }
    }

    handleScroll();

    window.addEventListener('scroll', handleScroll, {
      passive: true,
    });

    document.addEventListener('pointerdown', handlePointer);

    return () => {
      window.removeEventListener('scroll', handleScroll);
      document.removeEventListener('pointerdown', handlePointer);
    };
  }, []);

  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;

      if (exploreOpen) {
        setExploreOpen(false);
        exploreButtonRef.current?.focus();
      }

      if (mobileOpen) {
        setMobileOpen(false);
        mobileButtonRef.current?.focus();
      }
    }

    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('keydown', handleEscape);
    };
  }, [exploreOpen, mobileOpen]);

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)');

    function handleResize() {
      setMobileOpen(false);
      setExploreOpen(false);
    }

    media.addEventListener('change', handleResize);

    return () => {
      media.removeEventListener('change', handleResize);
    };
  }, []);

  function renderLanguageSelector() {
    if (!onLocaleChange) return null;

    return (
      <div className="vv-nav-language">
        <Globe2 size={17} aria-hidden="true" />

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

        <ChevronDown size={12} aria-hidden="true" />
      </div>
    );
  }

  function renderDiscoveries() {
    return discoveries.map((item) => {
      const Icon = item.icon;
      const content = item[locale];

      return (
        <Link
          key={item.id}
          href={item.href}
          onClick={closeMenus}
          className="vv-nav-discovery-link"
        >
          <span
            className={
              'vv-nav-discovery-icon vv-nav-icon-' + item.color
            }
          >
            <Icon size={22} aria-hidden="true" />
          </span>

          <span className="vv-nav-discovery-copy">
            <strong>{content.title}</strong>
            <small>{content.description}</small>
          </span>

          <ArrowRight
            size={15}
            aria-hidden="true"
            className="vv-nav-discovery-arrow"
          />
        </Link>
      );
    });
  }

  return (
    <header
      ref={headerRef}
      lang={locale}
      className={
        'vv-visual-header' + (scrolled ? ' is-scrolled' : '')
      }
    >
      <div className="vv-marketing-container vv-nav-inner">
        <Link
          href="/"
          aria-label="VidyaVerse home"
          className="vv-nav-brand"
          onClick={closeMenus}
        >
          <BrandLogo showTagline={false} locale={locale} />
        </Link>

        <nav
          className="vv-nav-desktop"
          aria-label={hi ? 'मुख्य नेविगेशन' : 'Main navigation'}
        >
          <div className="vv-nav-explore">
            <button
              ref={exploreButtonRef}
              type="button"
              className="vv-nav-link"
              aria-expanded={exploreOpen}
              aria-controls={exploreId}
              onClick={() => setExploreOpen((value) => !value)}
            >
              {messages.explore}

              <motion.span
                animate={{ rotate: exploreOpen ? 180 : 0 }}
                transition={transition}
                className="vv-nav-chevron"
              >
                <ChevronDown size={15} aria-hidden="true" />
              </motion.span>
            </button>

            <AnimatePresence>
              {exploreOpen && (
                <motion.div
                  id={exploreId}
                  className="vv-nav-mega-menu"
                  initial={{
                    opacity: 0,
                    y: reduced ? 0 : -8,
                  }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{
                    opacity: 0,
                    y: reduced ? 0 : -8,
                  }}
                  transition={transition}
                >
                  <div className="vv-nav-mega-content">
                    <p className="vv-nav-eyebrow">
                      {hi
                        ? 'सीखने का नया तरीका'
                        : 'Discover a new way to learn'}
                    </p>

                    <div className="vv-nav-discovery-grid">
                      {renderDiscoveries()}
                    </div>
                  </div>

                  <Link
                    href="/#explore"
                    onClick={closeMenus}
                    className="vv-nav-feature"
                  >
                    <DiscoveryGraphic />

                    <div className="vv-nav-feature-copy">
                      <small>
                        {hi
                          ? 'इंटरैक्टिव लर्निंग'
                          : 'Interactive learning'}
                      </small>

                      <strong>
                        {hi
                          ? 'किताबों से आगे सीखें'
                          : 'Learning beyond textbooks'}
                      </strong>

                      <span>
                        {hi
                          ? 'प्रयोगशाला खोजें'
                          : 'Explore the laboratory'}

                        <ArrowRight
                          size={14}
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                  </Link>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <Link
            href="/#how-it-works"
            className="vv-nav-link"
            onClick={closeMenus}
          >
            {messages.howItWorks}
          </Link>

          <Link
            href="/#parents"
            className="vv-nav-link"
            onClick={closeMenus}
          >
            {messages.forParents}
          </Link>
        </nav>

        <div className="vv-nav-actions">
          <div className="vv-nav-desktop-language">
            {renderLanguageSelector()}
          </div>

          <Link
            href="/login"
            className="vv-nav-login"
            onClick={closeMenus}
          >
            {messages.login}
          </Link>

          <Link
            href="/register"
            className="vv-nav-cta"
            onClick={closeMenus}
          >
            {messages.getStarted}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>

          <button
            ref={mobileButtonRef}
            type="button"
            className="vv-nav-mobile-toggle"
            aria-expanded={mobileOpen}
            aria-controls={mobileId}
            aria-label={
              mobileOpen
                ? hi ? 'मेनू बंद करें' : 'Close menu'
                : hi ? 'मेनू खोलें' : 'Open menu'
            }
            onClick={() => {
              setExploreOpen(false);
              setMobileOpen((value) => !value);
            }}
          >
            {mobileOpen ? (
              <X size={24} aria-hidden="true" />
            ) : (
              <Menu size={24} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.nav
            id={mobileId}
            aria-label={hi ? 'मोबाइल नेविगेशन' : 'Mobile navigation'}
            className="vv-nav-mobile-panel"
            initial={{
              opacity: 0,
              y: reduced ? 0 : -8,
            }}
            animate={{ opacity: 1, y: 0 }}
            exit={{
              opacity: 0,
              y: reduced ? 0 : -8,
            }}
            transition={transition}
          >
            <p className="vv-nav-eyebrow">
              {messages.explore}
            </p>

            <div className="vv-nav-discovery-grid">
              {renderDiscoveries()}
            </div>

            <div className="vv-nav-mobile-links">
              <Link
                href="/#how-it-works"
                onClick={closeMenus}
              >
                {messages.howItWorks}
              </Link>

              <Link
                href="/#parents"
                onClick={closeMenus}
              >
                {messages.forParents}
              </Link>

              <Link href="/login" onClick={closeMenus}>
                {messages.login}
              </Link>

              {renderLanguageSelector()}
            </div>

            <Link
              href="/register"
              className="vv-nav-cta"
              onClick={closeMenus}
            >
              {messages.getStarted}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
