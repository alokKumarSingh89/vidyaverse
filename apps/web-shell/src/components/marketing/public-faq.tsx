'use client';

import {
  useId,
  useState,
} from 'react';

import Link from 'next/link';

import {
  ArrowRight,
  CircleHelp,
  Plus,
} from 'lucide-react';

import { motion } from 'motion/react';
import { useSafeReducedMotion } from '@/hooks/use-safe-reduced-motion';

import {
  faqCategories,
  faqItems,
} from '@/lib/public/faq-content';

import type {
  FaqCategory,
} from '@/lib/public/faq-content';

import type {
  Locale,
} from '@/lib/i18n/public-messages';

export function PublicFaq({
  locale,
}: Readonly<{
  locale: Locale;
}>) {
  const hi = locale === 'hi';

  const id = useId();

  const reducedMotion = useSafeReducedMotion();

  const [category, setCategory] =
    useState<FaqCategory>('all');

  const [expanded, setExpanded] =
    useState<string | null>(
      'about-vidyaverse',
    );

  const visibleQuestions =
    faqItems.filter(
      (item) =>
        category === 'all' ||
        item.category === category,
    );

  function selectCategory(
    nextCategory: FaqCategory,
  ) {
    setCategory(nextCategory);

    setExpanded((current) => {
      const remainsVisible =
        faqItems.some(
          (item) =>
            item.id === current &&
            (
              nextCategory === 'all' ||
              item.category === nextCategory
            ),
        );

      return remainsVisible
        ? current
        : null;
    });
  }

  return (
    <section
      id="faq"
      className="vv-marketing-container vv-marketing-section vv-final-faq"
      aria-labelledby={id + '-heading'}
    >
      <div className="vv-final-faq-layout">
        <div className="vv-final-faq-intro">
          <span className="vv-final-faq-icon">
            <CircleHelp
              size={27}
              aria-hidden="true"
            />
          </span>

          <p className="vv-final-eyebrow">
            {hi
              ? 'आपके प्रश्न, हमारे उत्तर'
              : 'EVERYTHING YOU NEED TO KNOW'}
          </p>

          <h2 id={id + '-heading'}>
            {hi
              ? 'अक्सर पूछे जाने वाले प्रश्न'
              : 'Frequently asked questions'}
          </h2>

          <p className="vv-final-faq-description">
            {hi
              ? 'VidyaVerse के शैक्षिक अनुभवों, तकनीक और भविष्य की सुविधाओं के बारे में जानें।'
              : 'Learn more about our educational experiences, technology and the future of interactive learning.'}
          </p>

          <Link
            href="/support"
            className="vv-final-support-link"
          >
            {hi
              ? 'अधिक सहायता प्राप्त करें'
              : 'Need more information?'}

            <ArrowRight
              size={16}
              aria-hidden="true"
            />
          </Link>
        </div>

        <div className="vv-final-faq-content">
          <div
            className="vv-final-faq-filters"
            role="group"
            aria-label={
              hi
                ? 'प्रश्न श्रेणी'
                : 'FAQ category'
            }
          >
            {faqCategories.map(
              (item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={
                    category === item.id
                  }
                  onClick={() =>
                    selectCategory(item.id)
                  }
                >
                  {item.label[locale]}
                </button>
              ),
            )}
          </div>

          <p
            className="vv-final-faq-count"
            aria-live="polite"
          >
            {visibleQuestions.length}
            {' '}
            {hi
              ? 'प्रश्न'
              : visibleQuestions.length === 1
                ? 'question'
                : 'questions'}
          </p>

          <div className="vv-final-faq-list">
            {visibleQuestions.map((item) => {
              const open =
                expanded === item.id;

              const buttonId =
                id + '-' + item.id + '-button';

              const panelId =
                id + '-' + item.id + '-panel';

              return (
                <article
                  key={item.id}
                  className="vv-final-faq-item"
                  data-expanded={open}
                >
                  <h3>
                    <button
                      id={buttonId}
                      type="button"
                      aria-expanded={open}
                      aria-controls={panelId}
                      onClick={() =>
                        setExpanded(
                          open ? null : item.id,
                        )
                      }
                    >
                      <span>
                        {item.question[locale]}
                      </span>

                      <motion.span
                        className="vv-final-faq-toggle"
                        initial={false}
                        animate={{
                          rotate: open ? 45 : 0,
                        }}
                        transition={{
                          duration:
                            reducedMotion ? 0 : 0.2,
                        }}
                      >
                        <Plus
                          size={18}
                          aria-hidden="true"
                        />
                      </motion.span>
                    </button>
                  </h3>

                  <motion.div
                    id={panelId}
                    role="region"
                    aria-labelledby={buttonId}
                    aria-hidden={!open}
                    className="vv-final-faq-answer"
                    initial={false}
                    animate={{
                      height: open ? 'auto' : 0,
                      opacity: open ? 1 : 0,
                    }}
                    transition={{
                      duration:
                        reducedMotion ? 0 : 0.25,
                      ease: 'easeInOut',
                    }}
                  >
                    <p>
                      {item.answer[locale]}
                    </p>
                  </motion.div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
