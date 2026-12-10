'use client';

import { Reveal } from '@/components/motion/reveal';

import { useState } from 'react';

import { PublicHeader } from '@/components/layout/public-header';
import { PublicFooter } from '@/components/layout/public-footer';
import { ConversionCta } from './conversion-cta';
import { PublicFaq } from './public-faq';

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

        <PublicFaq locale={locale} />
        <ConversionCta locale={locale} />
      </main>

      <PublicFooter locale={locale}  onLocaleChange={setLocale} />
    </div>
  );
}
