'use client';

import {
  useEffect,
  useState,
} from 'react';

import Link from 'next/link';

import {
  ArrowUp,
  Globe2,
} from 'lucide-react';

import {
  BrandLogo,
} from '@/components/brand/brand-logo';

import type {
  Locale,
} from '@/lib/i18n/public-messages';

interface PublicFooterProps {
  locale?: Locale;
  onLocaleChange?: (locale: Locale) => void;
}

interface FooterItem {
  en: string;
  hi: string;
  href: string;
  alternatives?: readonly string[];
}

interface FooterGroup {
  en: string;
  hi: string;
  items: readonly FooterItem[];
}

const groups: readonly FooterGroup[] = [
  {
    en: 'Discover',
    hi: 'खोजें',
    items: [
      {
        en: 'Learning laboratories',
        hi: 'शिक्षण प्रयोगशालाएँ',
        href: '/#explore',
        alternatives: [
          'learning-laboratories',
          'laboratories',
        ],
      },
      {
        en: 'Education levels',
        hi: 'शैक्षिक स्तर',
        href: '/#education-levels',
        alternatives: [
          'education',
          'levels',
          'catalog',
        ],
      },
      {
        en: 'Subject discovery',
        hi: 'विषय खोजें',
        href: '/#subjects',
        alternatives: [
          'subject-discovery',
          'catalog',
        ],
      },
      {
        en: 'Exploration studio',
        hi: 'अन्वेषण स्टूडियो',
        href: '/#exploration-studio',
        alternatives: [
          'how-it-works',
          'exploration',
          'studio',
        ],
      },
    ],
  },
  {
    en: 'Experiences',
    hi: 'शैक्षिक अनुभव',
    items: [
      {
        en: 'AI learning',
        hi: 'एआई शिक्षण',
        href: '/#ai-learning',
        alternatives: [
          'ai',
          'ai-demonstration',
          'ai-learning-demo',
          'ai-learning-demonstration',
        ],
      },
      {
        en: 'Assessments',
        hi: 'मूल्यांकन',
        href: '/#assessments',
        alternatives: [
          'assessment',
          'assessment-demo',
          'assessments-competitions',
        ],
      },
      {
        en: 'Competitions',
        hi: 'प्रतियोगिताएँ',
        href: '/#competitions',
        alternatives: [
          'assessments',
          'assessments-competitions',
        ],
      },
      {
        en: 'Immersive learning',
        hi: 'इमर्सिव शिक्षण',
        href: '/#immersive-learning',
        alternatives: [
          'immersive',
          'immersive-experience',
          'immersive-learning-experience',
        ],
      },
    ],
  },
  {
    en: 'For families',
    hi: 'परिवारों के लिए',
    items: [
      {
        en: 'Student experience',
        hi: 'विद्यार्थी अनुभव',
        href: '/#parents',
      },
      {
        en: 'Parent experience',
        hi: 'अभिभावक अनुभव',
        href: '/#parents',
      },
      {
        en: 'Frequently asked questions',
        hi: 'अक्सर पूछे जाने वाले प्रश्न',
        href: '/#faq',
      },
    ],
  },
  {
    en: 'Get started',
    hi: 'शुरुआत करें',
    items: [
      {
        en: 'Create account',
        hi: 'खाता बनाएँ',
        href: '/register',
      },
      {
        en: 'Sign in',
        hi: 'लॉग इन',
        href: '/login',
      },
      {
        en: 'Contact',
        hi: 'संपर्क',
        href: '/contact',
      },
      {
        en: 'Support',
        hi: 'सहायता',
        href: '/support',
      },
    ],
  },
];

const legalLinks: readonly FooterItem[] = [
  {
    en: 'Privacy',
    hi: 'गोपनीयता',
    href: '/privacy',
  },
  {
    en: 'Terms',
    hi: 'शर्तें',
    href: '/terms',
  },
  {
    en: 'Accessibility',
    hi: 'सुगम्यता',
    href: '/accessibility',
  },
];

function FooterNavigationLink({
  item,
  locale,
}: Readonly<{
  item: FooterItem;
  locale: Locale;
}>) {
  const [href, setHref] =
    useState(item.href);

  useEffect(() => {
    if (
      window.location.pathname !== '/' ||
      !item.href.startsWith('/#')
    ) {
      return;
    }

    const preferredId =
      item.href.slice(2);

    const candidates = [
      preferredId,
      ...(item.alternatives ?? []),
    ];

    const availableId =
      candidates.find(
        (candidate) =>
          document.getElementById(candidate),
      );

    setHref(
      availableId
        ? '/#' + availableId
        : '/#faq',
    );
  }, [item]);

  return (
    <Link href={href}>
      {item[locale]}
    </Link>
  );
}

export function PublicFooter({
  locale = 'en',
  onLocaleChange,
}: Readonly<PublicFooterProps>) {
  const hi = locale === 'hi';

  const year =
    new Date().getFullYear();

  function scrollToTop() {
    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;

    window.scrollTo({
      top: 0,
      behavior:
        reducedMotion ? 'instant' : 'smooth',
    });
  }

  return (
    <footer className="vv-final-footer">
      <div className="vv-marketing-container">
        <div className="vv-final-footer-grid">
          <div className="vv-final-footer-brand">
            <Link
              href="/"
              aria-label={
                hi
                  ? 'VidyaVerse मुख्य पृष्ठ'
                  : 'VidyaVerse home'
              }
            >
              <BrandLogo
                locale={locale}
              />
            </Link>

            <p>
              {hi
                ? 'दृश्य, इंटरैक्टिव और प्रयोग आधारित शिक्षा। एलकेजी से स्नातकोत्तर तक सीखने की एक नई दृष्टि।'
                : 'A new vision for education through visual, interactive and experiential learning, from LKG through Master’s degree.'}
            </p>

            <div className="vv-final-footer-status">
              <span
                className="vv-final-footer-status-dot"
                aria-hidden="true"
              />

              <span>
                {hi
                  ? 'सार्वजनिक उत्पाद डेमो'
                  : 'Public product demonstration'}
              </span>
            </div>
          </div>

          {groups.map((group) => (
            <nav
              key={group.en}
              className="vv-final-footer-nav"
              aria-label={group[locale]}
            >
              <h2>
                {group[locale]}
              </h2>

              <ul>
                {group.items.map((item) => (
                  <li key={item.en}>
                    <FooterNavigationLink
                      item={item}
                      locale={locale}
                    />
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="vv-final-footer-pilot">
          <div>
            <strong>
              {hi
                ? 'हमारी प्रारंभिक शैक्षिक योजना'
                : 'Our planned initial learning scope'}
            </strong>

            <p>
              {hi
                ? 'CBSE/NCERT · कक्षा 6–8 · गणित, अंग्रेज़ी और हिंदी'
                : 'CBSE/NCERT · Classes 6–8 · Mathematics, English and Hindi'}
            </p>
          </div>

          <span>
            {hi
              ? 'अधिक सुविधाएँ भविष्य में'
              : 'More experiences planned'}
          </span>
        </div>

        <div className="vv-final-footer-bottom">
          <p className="vv-final-footer-copyright">
            © {year} VidyaVerse.
            {' '}
            {hi
              ? 'सर्वाधिकार सुरक्षित।'
              : 'All rights reserved.'}
          </p>

          <nav
            className="vv-final-footer-legal"
            aria-label={
              hi
                ? 'कानूनी जानकारी'
                : 'Legal information'
            }
          >
            {legalLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
              >
                {item[locale]}
              </Link>
            ))}
          </nav>

          <div className="vv-final-footer-actions">
            {onLocaleChange && (
              <div className="vv-final-footer-language">
                <Globe2
                  size={16}
                  aria-hidden="true"
                />

                <select
                  aria-label={
                    hi
                      ? 'वेबसाइट की भाषा'
                      : 'Website language'
                  }
                  value={locale}
                  onChange={(event) => {
                    const nextLocale =
                      event.target.value;

                    if (
                      nextLocale === 'en' ||
                      nextLocale === 'hi'
                    ) {
                      onLocaleChange(nextLocale);
                    }
                  }}
                >
                  <option value="en">
                    English
                  </option>

                  <option value="hi">
                    हिंदी
                  </option>
                </select>
              </div>
            )}

            <button
              type="button"
              className="vv-final-footer-top"
              onClick={scrollToTop}
              aria-label={
                hi
                  ? 'पृष्ठ के ऊपर जाएँ'
                  : 'Back to top'
              }
              title={
                hi
                  ? 'पृष्ठ के ऊपर जाएँ'
                  : 'Back to top'
              }
            >
              <ArrowUp
                size={18}
                aria-hidden="true"
              />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
