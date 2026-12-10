'use client';

import { useState } from 'react';

import {
  Award,
  CalendarDays,
  ChevronRight,
  Medal,
  Trophy,
  Users,
} from 'lucide-react';

import { motion } from 'motion/react';
import { useSafeReducedMotion } from '@/hooks/use-safe-reduced-motion';

import type {
  AssessmentLocale,
  CompetitionPeriod,
  CompetitionSubject,
} from '@/lib/public/assessments/contracts';

import {
  getSampleLeaderboard,
} from '@/lib/public/assessments/assessment-engine';

const subjects = [
  {
    id: 'mathematics',
    en: 'Mathematics',
    hi: 'गणित',
  },
  {
    id: 'english',
    en: 'English',
    hi: 'अंग्रेज़ी',
  },
  {
    id: 'hindi',
    en: 'Hindi',
    hi: 'हिंदी',
  },
] as const;

export function CompetitionPreview({
  locale,
}: Readonly<{
  locale: AssessmentLocale;
}>) {
  const hi = locale === 'hi';

  const reducedMotion = useSafeReducedMotion();

  const [period, setPeriod] =
    useState<CompetitionPeriod>('monthly');

  const [subject, setSubject] =
    useState<CompetitionSubject>('mathematics');

  const [details, setDetails] = useState(false);

  const leaderboard = getSampleLeaderboard(
    period,
    subject,
  );

  const selectedSubject = subjects.find(
    (item) => item.id === subject,
  )!;

  const podium = [1, 0, 2].map((index) => ({
    rank: index + 1,
    entry: leaderboard[index],
  }));

  return (
    <section
      id="competitions"
      className="vv-marketing-container vv-marketing-section vv-competition-section"
      aria-labelledby="vv-competition-heading"
    >
      <div className="vv-exam-heading">
        <p className="vv-exam-eyebrow">
          <Trophy
            size={15}
            aria-hidden="true"
          />

          {hi
            ? 'सीखने की उपलब्धियाँ'
            : 'Celebrate learning achievements'}
        </p>

        <h2 id="vv-competition-heading">
          {hi
            ? 'सीखें, चुनौती लें और आगे बढ़ें।'
            : 'Learn together. Challenge yourself.'}
        </h2>

        <p>
          {hi
            ? 'मासिक और त्रैमासिक ज्ञान प्रतियोगिताओं का प्रस्तावित अनुभव देखें।'
            : 'Discover how future monthly and quarterly challenges could encourage consistent learning and academic achievement.'}
        </p>
      </div>

      <div className="vv-competition-grid">
        <article className="vv-competition-feature">
          <div className="vv-competition-feature-art">
            <div className="vv-competition-art-orbit orbit-one" />
            <div className="vv-competition-art-orbit orbit-two" />

            <motion.div
              className="vv-competition-trophy"
              initial={false}
              animate={{
                y: reducedMotion ? 0 : [0, -9, 0],
                rotate: reducedMotion ? 0 : [-3, 3, -3],
              }}
              transition={{
                duration: 4,
                repeat: reducedMotion ? 0 : 1,
                ease: 'easeInOut',
              }}
            >
              <Trophy
                size={88}
                strokeWidth={1.4}
                aria-hidden="true"
              />
            </motion.div>

            <span className="vv-competition-art-medal">
              <Medal
                size={26}
                aria-hidden="true"
              />
            </span>

            <span className="vv-competition-art-award">
              <Award
                size={24}
                aria-hidden="true"
              />
            </span>
          </div>

          <div className="vv-competition-feature-content">
            <span className="vv-competition-preview-label">
              {hi
                ? 'भविष्य की सुविधा'
                : 'Future capability preview'}
            </span>

            <h3>
              {hi
                ? 'विड्यावर्स ज्ञान लीग'
                : 'VidyaVerse Knowledge League'}
            </h3>

            <p>
              {hi
                ? 'विषय आधारित चुनौतियों में भाग लेने और अपनी शैक्षिक प्रगति देखने का प्रस्तावित अनुभव।'
                : 'Subject-based challenges designed to help learners practise regularly and celebrate academic progress.'}
            </p>

            <div
              className="vv-competition-period"
              role="group"
              aria-label={
                hi
                  ? 'प्रतियोगिता अवधि'
                  : 'Competition period'
              }
            >
              {(['monthly', 'quarterly'] as const)
                .map((item) => (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={period === item}
                    onClick={() => setPeriod(item)}
                  >
                    {item === 'monthly'
                      ? hi ? 'मासिक' : 'Monthly'
                      : hi ? 'त्रैमासिक' : 'Quarterly'}
                  </button>
                ))}
            </div>

            <div className="vv-competition-facts">
              <div>
                <CalendarDays
                  size={18}
                  aria-hidden="true"
                />

                <span>
                  <small>
                    {hi ? 'प्रस्तावित अवधि' : 'Planned cycle'}
                  </small>

                  <strong>
                    {period === 'monthly'
                      ? hi
                        ? 'हर महीने'
                        : 'Every month'
                      : hi
                        ? 'हर तीन महीने'
                        : 'Every three months'}
                  </strong>
                </span>
              </div>

              <div>
                <Users
                  size={18}
                  aria-hidden="true"
                />

                <span>
                  <small>
                    {hi ? 'उदाहरण समूह' : 'Sample group'}
                  </small>

                  <strong>
                    {hi ? 'कक्षा 6–8' : 'Classes 6–8'}
                  </strong>
                </span>
              </div>
            </div>

            <button
              type="button"
              className="vv-exam-secondary"
              aria-expanded={details}
              onClick={() =>
                setDetails((value) => !value)
              }
            >
              {details
                ? hi
                  ? 'विवरण छिपाएँ'
                  : 'Hide challenge details'
                : hi
                  ? 'चुनौती का विवरण देखें'
                  : 'Explore challenge details'}

              <ChevronRight
                size={16}
                aria-hidden="true"
              />
            </button>

            {details && (
              <motion.div
                className="vv-competition-details"
                initial={{
                  opacity: reducedMotion ? 1 : 0,
                }}
                animate={{ opacity: 1 }}
              >
                <h4>
                  {hi
                    ? 'प्रस्तावित भागीदारी प्रक्रिया'
                    : 'Planned participation journey'}
                </h4>

                <ol>
                  <li>
                    {hi
                      ? 'अपनी कक्षा और विषय चुनें।'
                      : 'Choose an eligible class and subject.'}
                  </li>

                  <li>
                    {hi
                      ? 'निर्धारित समय में परीक्षा दें।'
                      : 'Complete the scheduled assessment.'}
                  </li>

                  <li>
                    {hi
                      ? 'सत्यापित परिणाम और रैंकिंग देखें।'
                      : 'Review verified results and rankings.'}
                  </li>
                </ol>

                <p>
                  {hi
                    ? 'नियम, पात्रता और पुरस्कार लॉन्च से पहले तय किए जाएँगे।'
                    : 'Eligibility, competition rules and any rewards will be confirmed before launch.'}
                </p>
              </motion.div>
            )}
          </div>
        </article>

        <article className="vv-competition-leaderboard">
          <header className="vv-competition-board-header">
            <div>
              <h3>
                {hi
                  ? 'उदाहरण लीडरबोर्ड'
                  : 'Sample leaderboard'}
              </h3>

              <p>
                {period === 'monthly'
                  ? hi
                    ? 'मासिक चुनौती'
                    : 'Monthly challenge'
                  : hi
                    ? 'त्रैमासिक चुनौती'
                    : 'Quarterly challenge'}
                {' · '}
                {selectedSubject[locale]}
              </p>
            </div>

            <Trophy
              size={23}
              aria-hidden="true"
            />
          </header>

          <label className="vv-competition-filter">
            <span>
              {hi ? 'विषय चुनें' : 'Filter by subject'}
            </span>

            <select
              value={subject}
              onChange={(event) =>
                setSubject(
                  event.target.value as CompetitionSubject,
                )
              }
            >
              {subjects.map((item) => (
                <option
                  key={item.id}
                  value={item.id}
                >
                  {item[locale]}
                </option>
              ))}
            </select>
          </label>

          <div
            className="vv-competition-podium"
            aria-hidden="true"
          >
            {podium.map(({ rank, entry }) => (
              <motion.div
                key={entry.id}
                className="vv-competition-podium-item"
                data-rank={rank}
                initial={{
                  opacity: reducedMotion ? 1 : 0,
                  y: reducedMotion ? 0 : 10,
                }}
                animate={{
                  opacity: 1,
                  y: 0,
                }}
                transition={{
                  duration: reducedMotion ? 0 : 0.35,
                }}
              >
                <span className="vv-competition-avatar">
                  {entry.name.en.slice(-1)}
                </span>

                <strong>{entry.name[locale]}</strong>

                <div className="vv-competition-podium-block">
                  <Medal size={20} />

                  <b>{rank}</b>

                  <small>
                    {entry.points}
                    {' '}
                    {hi ? 'अंक' : 'pts'}
                  </small>
                </div>
              </motion.div>
            ))}
          </div>

          <div className="vv-competition-table-wrap">
            <table className="vv-competition-table">
              <caption className="sr-only">
                {hi
                  ? 'काल्पनिक प्रतियोगिता रैंकिंग'
                  : 'Fictional competition rankings'}
              </caption>

              <thead>
                <tr>
                  <th scope="col">
                    {hi ? 'स्थान' : 'Rank'}
                  </th>

                  <th scope="col">
                    {hi ? 'विद्यार्थी' : 'Participant'}
                  </th>

                  <th scope="col">
                    {hi ? 'अंक' : 'Points'}
                  </th>
                </tr>
              </thead>

              <tbody>
                {leaderboard.map((entry, index) => (
                  <tr key={entry.id}>
                    <td>
                      <span
                        className="vv-competition-rank"
                        data-rank={index + 1}
                      >
                        {index + 1}
                      </span>
                    </td>

                    <td>{entry.name[locale]}</td>

                    <td>
                      <div className="vv-competition-points">
                        <div
                          className="vv-competition-point-track"
                          aria-hidden="true"
                        >
                          <motion.span
                            initial={{
                              width: reducedMotion
                                ? entry.points + '%'
                                : '0%',
                            }}
                            animate={{
                              width: entry.points + '%',
                            }}
                            transition={{
                              duration:
                                reducedMotion ? 0 : 0.6,
                            }}
                          />
                        </div>

                        <strong>{entry.points}</strong>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="vv-competition-disclaimer">
            {hi
              ? 'सभी नाम और अंक काल्पनिक हैं। कोई लाइव प्रतियोगिता या पुरस्कार नहीं।'
              : 'All participants and scores are fictional. No live competition or rewards.'}
          </p>
        </article>
      </div>
    </section>
  );
}
