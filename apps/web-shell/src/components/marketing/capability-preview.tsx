'use client';

import {
  Glasses,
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
    <section className="vv-marketing-container vv-marketing-section">
      <SectionHeading
        title={
          hi
            ? 'कक्षा से आगे की शिक्षा'
            : 'Beyond the classroom'
        }
      />

      <article
        id="immersive-learning"
        className="vv-marketing-card scroll-mt-28"
      >
        <Glasses
          size={40}
          className="text-primary"
          aria-hidden="true"
        />

        <h3 className="mt-4 text-xl font-bold">
          {hi
            ? 'भविष्य की प्रयोगशालाएँ'
            : 'Immersive learning environments'}
        </h3>

        <p className="mt-3 text-muted">
          {hi
            ? 'आभासी वातावरण में शिक्षा का अनुभव।'
            : 'Experience educational concepts in immersive virtual environments.'}
        </p>

        <p className="mt-4 text-xs font-semibold text-secondary">
          {hi
            ? 'भविष्य की सुविधा · VR / MR / XR'
            : 'Future capability · VR / MR / XR'}
        </p>
      </article>

      <div
        id="parents"
        className="mt-16 grid scroll-mt-28 gap-6 md:grid-cols-2"
      >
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
