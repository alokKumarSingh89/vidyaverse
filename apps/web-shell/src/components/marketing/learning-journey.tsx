'use client';

import Link from 'next/link';

import { Shapes, Box, Orbit, HeartPulse, Eye, Hand, Lightbulb } from 'lucide-react';

import { Carousel } from '@/components/ui/carousel';
import { SectionHeading } from '@/components/ui/section-heading';

import { getPublicMessages, type Locale } from '@/lib/i18n/public-messages';

const laboratories = [
  {
    id: 'geometry',
    title: ['Geometry laboratory', 'ज्यामिति प्रयोगशाला'],
    description: [
      'Change dimensions and discover mathematical relationships.',
      'आयाम बदलें और गणितीय संबंध समझें।',
    ],
    icon: Shapes,
    available: true,
  },
  {
    id: 'cube',
    title: ['3D shapes', 'त्रिआयामी आकृतियाँ'],
    description: ['Rotate and inspect three-dimensional objects.', 'त्रिआयामी वस्तुओं को घुमाकर देखें।'],
    icon: Box,
    available: true,
  },
  {
    id: 'space',
    title: ['Solar system', 'सौर मंडल'],
    description: ['Discover planets and orbital motion.', 'ग्रहों और उनकी कक्षाओं को समझें।'],
    icon: Orbit,
    available: false,
  },
  {
    id: 'anatomy',
    title: ['Human anatomy', 'मानव शरीर'],
    description: ['Explore the structure of the human body.', 'मानव शरीर की संरचना समझें।'],
    icon: HeartPulse,
    available: false,
  },
];

export function LearningJourney({ locale }: Readonly<{ locale: Locale }>) {
  const hi = locale === 'hi';
  const index = hi ? 1 : 0;
  const messages = getPublicMessages(locale);

  const steps = [
    {
      icon: Eye,
      title: hi ? 'खोजें' : 'Discover',
      description: hi ? 'अवधारणा को देखें।' : 'See a concept in action.',
    },
    {
      icon: Hand,
      title: hi ? 'जानें' : 'Explore',
      description: hi ? 'प्रयोग करें और परिणाम देखें।' : 'Experiment and observe the results.',
    },
    {
      icon: Lightbulb,
      title: hi ? 'समझें' : 'Understand',
      description: hi ? 'अवधारणा को गहराई से समझें।' : 'Connect observations to understanding.',
    },
  ];

  return (
    <section id="how-it-works" className="scroll-mt-28 border-y border-slate-100 bg-white">
      <div className="vv-marketing-container vv-marketing-section">
        <SectionHeading
          title={hi ? 'सीखने का नया अनुभव' : 'Learning you can interact with'}
          description={
            hi
              ? 'अवधारणाओं को प्रयोग के माध्यम से समझें।'
              : 'Move beyond passive reading with interactive learning experiences.'
          }
        />

        <Carousel
          label={hi ? 'प्रयोगशालाएँ' : 'Interactive laboratories'}
          previousLabel={messages.previous}
          nextLabel={messages.next}
          items={laboratories.map((lab) => ({
            id: lab.id,
            content: (
              <article className="vv-marketing-card h-full">
                <div className="mb-5 grid h-36 place-items-center rounded-2xl bg-primary-soft text-primary">
                  <lab.icon size={64} strokeWidth={1.3} aria-hidden="true" />
                </div>

                <h3 className="text-lg font-bold">{lab.title[index]}</h3>

                <p className="mt-2 text-sm leading-relaxed text-muted">{lab.description[index]}</p>

                {lab.available ? (
                  <Link
                    href="/#hero-demo"
                    className="mt-4 inline-flex min-h-11 items-center font-semibold text-primary"
                  >
                    {messages.tryDemo}
                  </Link>
                ) : (
                  <p className="mt-4 text-xs font-semibold text-muted">
                    {hi ? 'भविष्य की योजना' : 'Future preview'}
                  </p>
                )}
              </article>
            ),
          }))}
        />

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {steps.map((step) => (
            <article key={step.title} className="flex items-start gap-4">
              <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary">
                <step.icon size={26} aria-hidden="true" />
              </div>

              <div>
                <h3 className="text-lg font-bold">{step.title}</h3>
                <p className="mt-2 text-sm text-muted">{step.description}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
