import Image from 'next/image';

import { SectionHeading } from '@/components/ui/section-heading';
import { localize, type LocalText } from '@/lib/public/catalog';
import { methodologyAssets, type MethodologyAssetId } from '@/lib/public/methodology-assets';

import type { Locale } from '@/lib/i18n/public-messages';

interface MethodologyStep {
  id: MethodologyAssetId;
  title: LocalText;
  description: LocalText;
}

const steps: readonly MethodologyStep[] = [
  {
    id: 'discover',
    title: ['Discover', 'खोजें'],
    description: [
      'Explore concepts through visual explanations.',
      'दृश्य व्याख्याओं से नई अवधारणाएँ जानें।',
    ],
  },
  {
    id: 'interact',
    title: ['Interact', 'इंटरैक्ट करें'],
    description: [
      'Rotate, zoom and manipulate learning objects.',
      'शैक्षिक वस्तुओं को घुमाएँ और करीब से देखें।',
    ],
  },
  {
    id: 'experiment',
    title: ['Experiment', 'प्रयोग करें'],
    description: ['Change variables and observe the results.', 'मान बदलें और परिणामों को समझें।'],
  },
  {
    id: 'understand',
    title: ['Understand', 'समझें'],
    description: [
      'Build confidence through practice and feedback.',
      'अभ्यास और प्रतिक्रिया से आत्मविश्वास बढ़ाएँ।',
    ],
  },
];

export function LearningMethodology({ locale }: Readonly<{ locale: Locale }>) {
  const hi = locale === 'hi';

  return (
    <section
      id="how-it-works"
      aria-labelledby="methodology-heading"
      className="vv-marketing-container vv-marketing-section vv-methodology scroll-mt-28"
    >
      <SectionHeading
        id="methodology-heading"
        title={hi ? 'सीखने का बेहतर तरीका' : 'A better way to learn'}
        description={
          hi
            ? 'जिज्ञासा से आत्मविश्वास तक, हर कदम पर नई खोज।'
            : 'From curiosity to confidence, one discovery at a time.'
        }
      />

      <ol className="vv-methodology-grid">
        {steps.map((step, index) => (
          <li key={step.id} className="vv-methodology-card">
            <Image
              src={methodologyAssets[step.id]}
              alt=""
              width={640}
              height={360}
              unoptimized={methodologyAssets[step.id].endsWith('.svg')}
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
              className="vv-methodology-image"
            />

            <div className="vv-methodology-body">
              <span className="vv-methodology-step">
                {hi ? 'चरण' : 'Step'} {String(index + 1).padStart(2, '0')}
              </span>

              <h3>{localize(step.title, locale)}</h3>

              <p>{localize(step.description, locale)}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
