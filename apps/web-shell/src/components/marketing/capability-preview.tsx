'use client';

import {
  GraduationCap,
  Users,
} from 'lucide-react';

import {
  SectionHeading,
} from '@/components/ui/section-heading';

import type {
  Locale,
} from '@/lib/i18n/public-messages';

export function CapabilityPreview({
  locale,
}: Readonly<{
  locale: Locale;
}>) {
  const hi = locale === 'hi';

  return (
    <section
      id="parents"
      className="vv-marketing-container vv-marketing-section scroll-mt-28"
    >
      <SectionHeading
        title={
          hi
            ? 'विद्यार्थियों और अभिभावकों के लिए'
            : 'Learning together'
        }
      />

      <div className="grid gap-6 md:grid-cols-2">
        <article className="rounded-3xl bg-primary-soft p-8">
          <GraduationCap
            size={36}
            className="text-primary"
            aria-hidden="true"
          />

          <h3 className="mt-4 text-2xl font-bold">
            {hi
              ? 'विद्यार्थियों के लिए'
              : 'For curious learners'}
          </h3>

          <p className="mt-4 leading-relaxed text-muted">
            {hi
              ? 'अपनी गति से सीखें और प्रयोग करें।'
              : 'Explore concepts at your own pace, experiment freely and build confidence through understanding.'}
          </p>
        </article>

        <article className="rounded-3xl bg-teal-50 p-8">
          <Users
            size={36}
            className="text-secondary"
            aria-hidden="true"
          />

          <h3 className="mt-4 text-2xl font-bold">
            {hi
              ? 'अभिभावकों के लिए'
              : 'For supportive parents'}
          </h3>

          <p className="mt-4 leading-relaxed text-muted">
            {hi
              ? 'बच्चों की शिक्षा को समझें और उनका सहयोग करें।'
              : 'Support your child’s learning journey. Progress insights and multilingual assistance are planned capabilities.'}
          </p>
        </article>
      </div>
    </section>
  );
}
