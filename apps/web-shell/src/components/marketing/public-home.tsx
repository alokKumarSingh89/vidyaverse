'use client';

import { Reveal } from '@/components/motion/reveal';

import { useState } from 'react';
import Link from 'next/link';

import { PublicHeader } from '@/components/layout/public-header';
import { PublicFooter } from '@/components/layout/public-footer';

import { ProductHero, type HeroDemo } from './product-hero';
import { LearningJourney } from './learning-journey';
import { CatalogSection } from './catalog-section';
import { CapabilityPreview } from './capability-preview';
import { ImmersivePreview } from './immersive/immersive-preview';
import { AssessmentPreview } from './assessments/assessment-preview';
import { CompetitionPreview } from './assessments/competition-preview';
import { AiLearningPreview } from './ai-learning/ai-learning-preview';
import { LearningMethodology } from './learning-methodology';

import type { PublicCatalog } from '@/lib/public/catalog';
import type { Locale } from '@/lib/i18n/public-messages';

export function PublicHome({ catalog }: Readonly<{ catalog: PublicCatalog }>) {
  const [locale, setLocale] = useState<Locale>('en');
  const [heroDemo, setHeroDemo] = useState<HeroDemo>(0);
  const hi = locale === 'hi';

  const questions = hi
    ? [
        ['क्या उपलब्ध है?', 'यह एक सार्वजनिक इंटरैक्टिव डेमो है।'],
        ['पायलट किसके लिए है?', 'कक्षा 6–8 के लिए गणित, अंग्रेज़ी और हिंदी।'],
        ['क्या एआई लाइव है?', 'नहीं, यह पूर्वलिखित उदाहरण है।'],
      ]
    : [
        ['What is available?', 'This is a public demonstration, not a complete learning platform.'],
        ['Who is the planned pilot for?', 'CBSE/NCERT Classes 6–8 Mathematics, English and Hindi.'],
        ['Is AI live?', 'No. The AI explanation is a scripted preview.'],
        [
          'Will VidyaVerse support university education?',
          'Yes, the product roadmap covers LKG through Master’s education.',
        ],
        [
          'Are competitions currently available?',
          'Live competitions and rewards are planned future capabilities.',
        ],
      ];

  return (
    <div lang={locale} className="vv-public">
      <a href="#main-content" className="sr-only focus:not-sr-only">
        {hi ? 'मुख्य सामग्री' : 'Skip to content'}
      </a>

      <PublicHeader locale={locale} onLocaleChange={setLocale} />

      <main id="main-content">
        <ProductHero locale={locale} slide={heroDemo} onSlideChange={setHeroDemo} />
        <Reveal>
<LearningJourney locale={locale} onLaunchDemo={setHeroDemo} />
</Reveal>

        <Reveal>
<CatalogSection catalog={catalog} locale={locale} />
</Reveal>

        <Reveal>
<LearningMethodology locale={locale} />
</Reveal>

        <Reveal>
<AiLearningPreview locale={locale} />
        <AssessmentPreview locale={locale} />
        <CompetitionPreview locale={locale} />

        <ImmersivePreview locale={locale} />

        <CapabilityPreview locale={locale} />
</Reveal>

        <section id="faq" className="vv-marketing-container pb-16">
          <div className="mx-auto max-w-3xl">
            <h2 className="vv-display-section-heading mb-8 text-center">
              {hi ? 'अक्सर पूछे जाने वाले प्रश्न' : 'Frequently asked questions'}
            </h2>

            {questions.map(([question, answer]) => (
              <details
                key={question}
                className="mt-3 rounded-xl border border-slate-200 bg-white p-5"
              >
                <summary className="cursor-pointer font-semibold">{question}</summary>

                <p className="mt-3 leading-relaxed text-muted">{answer}</p>
              </details>
            ))}
          </div>

          <div className="mt-16 rounded-3xl bg-primary-soft px-6 py-12 text-center">
            <h2 className="vv-display-section-heading">
              {hi ? 'अपनी खोज शुरू करें' : 'Start your next discovery'}
            </h2>

            <p className="mx-auto mt-4 max-w-xl text-muted">
              {hi
                ? 'VidyaVerse के साथ शिक्षा का नया अनुभव खोजें।'
                : 'Discover a more interactive approach to education with VidyaVerse.'}
            </p>

            <Link
              href="/register"
              className="mt-6 inline-block rounded-xl bg-primary px-6 py-4 font-semibold text-white"
            >
              {hi ? 'पंजीकरण करें' : 'Register'}
            </Link>
          </div>
        </section>
      </main>

      <PublicFooter locale={locale} />
    </div>
  );
}
