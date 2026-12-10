'use client';

import { ArrowUpRight, Clock, PlayCircle } from 'lucide-react';

import { Carousel } from '@/components/ui/carousel';
import { SectionHeading } from '@/components/ui/section-heading';

import Image from 'next/image';
import type { HeroDemo } from './product-hero';

import { getPublicMessages, type Locale } from '@/lib/i18n/public-messages';

type LocalText = readonly [string, string];

interface Laboratory {
  id: string;
  image: string;
  category: LocalText;
  title: LocalText;
  description: LocalText;
  demo: HeroDemo | null;
}

const laboratories: readonly Laboratory[] = [
  {
    id: 'geometry',
    image: '/images/experiences/geometry-laboratory.webp',
    category: ['Mathematics · 2D', 'गणित · 2D'],
    title: ['Geometry laboratory', 'ज्यामिति प्रयोगशाला'],
    description: [
      'Experiment with dimensions and discover mathematical relationships.',
      'आयाम बदलें और गणितीय संबंध समझें।',
    ],
    demo: 1,
  },
  {
    id: 'cube',
    image: '/images/experiences/3d-shapes.webp',
    category: ['Mathematics · 3D', 'गणित · 3D'],
    title: ['3D shapes', 'त्रिआयामी आकृतियाँ'],
    description: [
      'Rotate, zoom and discover solid objects from different angles.',
      'त्रिआयामी वस्तुओं को अलग-अलग कोणों से देखें।',
    ],
    demo: 0,
  },
  {
    id: 'space',
    image: '/images/experiences/solar-system.webp',
    category: ['Science · Astronomy', 'विज्ञान · खगोल विज्ञान'],
    title: ['Solar system', 'सौर मंडल'],
    description: [
      'Explore planets and discover how our solar system works.',
      'ग्रहों और सौर मंडल की संरचना को समझें।',
    ],
    demo: null,
  },
  {
    id: 'anatomy',
    image: '/images/experiences/human-body.webp',
    category: ['Science · Biology', 'विज्ञान · जीव विज्ञान'],
    title: ['Human anatomy', 'मानव शरीर'],
    description: [
      'Discover the human body through visual exploration.',
      'दृश्य अनुभवों से मानव शरीर की संरचना समझें।',
    ],
    demo: null,
  },
];

export function LearningJourney({
  locale,
  onLaunchDemo,
}: Readonly<{
  locale: Locale;
  onLaunchDemo: (demo: HeroDemo) => void;
}>) {
  const hi = locale === 'hi';
  const index = hi ? 1 : 0;
  const messages = getPublicMessages(locale);

  return (
    <section
      id="how-it-works"
      aria-labelledby="laboratory-heading"
      className="vv-learning-labs scroll-mt-28"
    >
      <div className="vv-marketing-container vv-marketing-section">
        <div className="vv-lab-carousel">
          <Carousel
            label={hi ? 'प्रयोगशालाएँ' : 'Interactive laboratories'}
            previousLabel={messages.previous}
            nextLabel={messages.next}
            heading={
              <SectionHeading
                id="laboratory-heading"
                eyebrow={hi ? 'खोजें। प्रयोग करें। सीखें।' : 'Explore. Experiment. Discover.'}
                title={hi ? 'किताबों से आगे की शिक्षा' : 'Learning beyond textbooks.'}
                description={
                  hi
                    ? 'इंटरैक्टिव अनुभवों से जिज्ञासा को समझ में बदलें।'
                    : 'Turn curiosity into understanding with interactive learning experiences.'
                }
              />
            }
            items={laboratories.map((lab) => ({
              id: lab.id,
              content: (
                <article className="vv-lab-card">
                  <div className="vv-lab-artwork">
                    <Image
                      src={lab.image}
                      alt={lab.title[index]}
                      width={1344}
                      height={756}
                      sizes="(max-width: 639px) 86vw, (max-width: 1023px) 45vw, 30vw"
                      className="vv-lab-image"
                    />

                    {lab.demo !== null && (
                      <span className="vv-lab-demo-indicator">
                        <span aria-hidden="true" />
                        {hi ? 'इंटरैक्टिव डेमो' : 'Interactive demo'}
                      </span>
                    )}
                  </div>

                  <div className="vv-lab-card-body">
                    <p className="vv-lab-category">{lab.category[index]}</p>

                    <h3>{lab.title[index]}</h3>

                    <p className="vv-lab-description">{lab.description[index]}</p>

                    <div className="vv-lab-card-footer">
                      {lab.demo !== null ? (
                        <a
                          href="#hero-demo"
                          className="vv-lab-launch"
                          aria-label={
                            hi ? `${lab.title[index]} का डेमो देखें` : `Launch ${lab.title[index]} demo`
                          }
                          onClick={() => {
                            if (lab.demo !== null) {
                              onLaunchDemo(lab.demo);
                            }
                          }}
                        >
                          <PlayCircle size={17} aria-hidden="true" />

                          <span>{hi ? 'डेमो देखें' : 'Launch demo'}</span>

                          <ArrowUpRight size={16} aria-hidden="true" />
                        </a>
                      ) : (
                        <p className="vv-lab-future">
                          <Clock size={15} aria-hidden="true" />

                          {hi ? 'भविष्य की योजना' : 'Future experience'}
                        </p>
                      )}
                    </div>
                  </div>
                </article>
              ),
            }))}
          />
        </div>
      </div>
    </section>
  );
}
