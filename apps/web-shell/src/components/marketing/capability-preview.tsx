'use client';

import { useState } from 'react';

import { BrainCircuit, Trophy, Glasses, Users, GraduationCap } from 'lucide-react';

import { Tabs } from '@/components/ui/tabs';
import { SectionHeading } from '@/components/ui/section-heading';
import { Button } from '@/components/ui/button';

import type { Locale } from '@/lib/i18n/public-messages';

export function CapabilityPreview({ locale }: Readonly<{ locale: Locale }>) {
  const hi = locale === 'hi';
  const [answer, setAnswer] = useState<number | null>(null);

  return (
    <section className="vv-marketing-container vv-marketing-section">
      <SectionHeading title={hi ? 'सीखने के और तरीके' : 'More ways to build understanding'} />

      <div className="mt-6">
        <Tabs
          label={hi ? 'उत्पाद सुविधाएँ' : 'Product capabilities'}
          items={[
            {
              id: 'ai',
              label: hi ? 'एआई शिक्षा' : 'AI learning',
              content: (
                <article className="vv-marketing-card">
                  <BrainCircuit size={36} className="text-primary" aria-hidden="true" />

                  <h3 className="mt-4 text-xl font-bold">
                    {hi ? 'एआई आधारित व्याख्या' : 'AI-assisted explanation'}
                  </h3>

                  <p className="mt-2 text-xs font-semibold text-secondary">
                    {hi ? 'पूर्वलिखित उदाहरण, लाइव एआई नहीं।' : 'Scripted preview · not live AI'}
                  </p>

                  <div className="mt-6 rounded-2xl bg-primary-soft p-5">
                    <p className="font-semibold">
                      {hi
                        ? 'त्रिभुज का क्षेत्रफल कैसे निकालें?'
                        : 'Why is a triangle half the area of a rectangle?'}
                    </p>

                    <p className="mt-3 leading-relaxed text-muted">
                      {hi
                        ? 'एक जैसे दो समकोण त्रिभुज एक आयत बना सकते हैं।'
                        : 'Two identical right triangles can form a rectangle. Each covers half its area.'}
                    </p>
                  </div>
                </article>
              ),
            },
            {
              id: 'practice',
              label: hi ? 'अभ्यास' : 'Practice',
              content: (
                <article className="vv-marketing-card">
                  <h3 className="text-xl font-bold">
                    {hi ? 'अभ्यास प्रश्न' : 'Sample practice question'}
                  </h3>

                  <p className="mt-4 text-lg">{hi ? '4 × 6 कितना है?' : 'What is 4 × 6?'}</p>

                  <div className="mt-4 flex flex-wrap gap-3">
                    {[10, 24, 28].map((value) => (
                      <Button
                        key={value}
                        variant="secondary"
                        aria-pressed={answer === value}
                        onClick={() => setAnswer(value)}
                      >
                        {value}
                      </Button>
                    ))}
                  </div>

                  {answer !== null && (
                    <p role="status" className="mt-4 font-semibold text-secondary">
                      {answer === 24
                        ? hi
                          ? 'सही उत्तर!'
                          : 'Correct!'
                        : hi
                          ? 'फिर कोशिश करें।'
                          : 'Try again.'}
                    </p>
                  )}

                  <p className="mt-4 text-sm text-muted">
                    {hi ? 'उदाहरण प्रश्न।' : 'Demonstration question.'}
                  </p>
                </article>
              ),
            },
            {
              id: 'competition',
              label: hi ? 'प्रतियोगिता' : 'Competitions',
              content: (
                <article className="vv-marketing-card">
                  <Trophy size={40} className="text-amber-600" aria-hidden="true" />

                  <h3 className="mt-4 text-xl font-bold">
                    {hi ? 'मासिक ज्ञान प्रतियोगिता' : 'Monthly knowledge challenge'}
                  </h3>

                  <p className="mt-3 text-muted">
                    {hi
                      ? 'प्रतियोगिताएँ और पुरस्कार भविष्य के लिए प्रस्तावित हैं।'
                      : 'Explore our planned assessment and competition experience.'}
                  </p>

                  <p className="mt-4 text-xs font-semibold text-secondary">
                    {hi
                      ? 'कोई लाइव प्रतियोगिता या पुरस्कार नहीं।'
                      : 'Future preview · no live competitions or rewards'}
                  </p>
                </article>
              ),
            },
            {
              id: 'xr',
              label: hi ? 'इमर्सिव शिक्षा' : 'Immersive learning',
              content: (
                <article className="vv-marketing-card">
                  <Glasses size={40} className="text-primary" aria-hidden="true" />

                  <h3 className="mt-4 text-xl font-bold">
                    {hi ? 'भविष्य की प्रयोगशालाएँ' : 'Beyond the classroom'}
                  </h3>

                  <p className="mt-3 text-muted">
                    {hi
                      ? 'आभासी वातावरण में शिक्षा का अनुभव।'
                      : 'Experience educational concepts in immersive virtual environments.'}
                  </p>

                  <p className="mt-4 text-xs font-semibold text-secondary">
                    Future capability · VR / MR / XR
                  </p>
                </article>
              ),
            },
          ]}
        />
      </div>

      <div id="parents" className="mt-16 grid scroll-mt-28 gap-6 md:grid-cols-2">
        <article className="rounded-3xl bg-primary-soft p-8">
          <GraduationCap size={36} className="text-primary" aria-hidden="true" />

          <h3 className="mt-4 text-2xl font-bold">
            {hi ? 'विद्यार्थियों के लिए' : 'For curious learners'}
          </h3>

          <p className="mt-4 leading-relaxed text-muted">
            {hi
              ? 'अपनी गति से सीखें और प्रयोग करें।'
              : 'Explore concepts at your own pace, experiment freely and build confidence through understanding.'}
          </p>
        </article>

        <article className="rounded-3xl bg-teal-50 p-8">
          <Users size={36} className="text-secondary" aria-hidden="true" />

          <h3 className="mt-4 text-2xl font-bold">
            {hi ? 'अभिभावकों के लिए' : 'For supportive parents'}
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
