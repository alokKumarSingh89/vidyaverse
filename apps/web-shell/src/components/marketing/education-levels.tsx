import Image from 'next/image';

import { ArrowRight, BookOpen } from 'lucide-react';

import { Carousel } from '@/components/ui/carousel';
import { SectionHeading } from '@/components/ui/section-heading';

import { localize, type CatalogItem } from '@/lib/public/catalog';
import { getPublicMessages, type Locale } from '@/lib/i18n/public-messages';

import { EducationStageArtwork } from './education-stage-artwork';

const stageImages: Record<string, string> = {
  early: 'early-years',
  primary: 'primary-school',
  middle: 'middle-school',
  secondary: 'secondary-school',
  'senior-secondary': 'senior-secondary',
  degree: 'undergraduate',
  masters: 'postgraduate',
};

export function EducationLevels({
  levels,
  locale,
}: Readonly<{
  levels: readonly CatalogItem[];
  locale: Locale;
}>) {
  const hi = locale === 'hi';
  const messages = getPublicMessages(locale);
  const hasPilot = levels.some((item) => item.pilot);

  return (
    <div className="vv-education-levels">
      {levels.length === 0 && (
        <SectionHeading
          id="education-levels-heading"
          eyebrow={hi ? 'हर आयु के लिए शिक्षा' : 'Learning for every stage'}
          title={hi ? 'हर स्तर पर सीखें' : 'One platform. Every stage of learning.'}
          description={
            hi
              ? 'पहली खोज से उच्च शिक्षा तक, समझने का एक नया तरीका।'
              : 'From first discoveries to advanced degrees, a more meaningful way to learn.'
          }
        />
      )}

      <div className="vv-education-carousel">
        <Carousel
          label={hi ? 'शिक्षा स्तर' : 'Education levels'}
          previousLabel={hi ? 'पिछले शिक्षा स्तर' : 'Previous education levels'}
          nextLabel={hi ? 'अगले शिक्षा स्तर' : 'Next education levels'}
          heading={
            <SectionHeading
              id="education-levels-heading"
              eyebrow={hi ? 'हर आयु के लिए शिक्षा' : 'Learning for every stage'}
              title={hi ? 'हर स्तर पर सीखें' : 'One platform. Every stage of learning.'}
              description={
                hi
                  ? 'पहली खोज से उच्च शिक्षा तक, समझने का एक नया तरीका।'
                  : 'From first discoveries to advanced degrees, a more meaningful way to learn.'
              }
            />
          }
          emptyMessage={messages.empty}
          items={levels.map((item) => ({
            id: item.id,
            content: (
              <article
                className={`vv-education-card${item.pilot ? ' is-pilot' : ''}`}
                data-stage={item.id}
              >
                <div className="vv-education-artwork">
                  {stageImages[item.id] ? (
                    <Image
                      src={`/images/education-levels/${stageImages[item.id]}.webp`}
                      alt=""
                      width={1344}
                      height={756}
                      sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                      className="vv-education-photo"
                    />
                  ) : (
                    <EducationStageArtwork stage={item.id} />
                  )}

                  {item.pilot && (
                    <span className="vv-education-pilot-label">
                      {hi ? 'प्रारंभिक पायलट' : 'Initial pilot focus'}
                    </span>
                  )}
                </div>

                <div className="vv-education-card-body">
                  <h3>{localize(item.title, locale)}</h3>
                  <p className="vv-education-range">{localize(item.description, locale)}</p>

                  <div className="vv-education-card-footer">
                    {item.pilot ? (
                      <a href="#subjects">
                        {hi ? 'प्रस्तावित विषय देखें' : 'Explore planned subjects'}
                        <ArrowRight size={16} aria-hidden="true" />
                      </a>
                    ) : (
                      <span>{hi ? 'भविष्य की योजना' : 'Future expansion'}</span>
                    )}
                  </div>
                </div>
              </article>
            ),
          }))}
        />
      </div>

      {hasPilot && (
        <aside className="vv-education-pilot-note">
          <span className="vv-education-pilot-icon">
            <BookOpen size={22} aria-hidden="true" />
          </span>

          <div>
            <h3>{hi ? 'कक्षा 6–8 से शुरुआत' : 'Starting with Classes 6–8'}</h3>

            <p>
              {hi
                ? 'प्रस्तावित CBSE/NCERT पायलट · गणित, अंग्रेज़ी और हिंदी'
                : 'Planned CBSE/NCERT pilot · Mathematics, English and Hindi'}
            </p>
          </div>
        </aside>
      )}
    </div>
  );
}
