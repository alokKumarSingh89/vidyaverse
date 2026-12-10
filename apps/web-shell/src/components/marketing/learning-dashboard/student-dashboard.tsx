'use client';

import { useState } from 'react';

import Link from 'next/link';

import {
  ArrowRight,
  Award,
  BookOpen,
  Calculator,
  CheckCircle2,
  Clock3,
  Flame,
  Languages,
  Target,
} from 'lucide-react';

import { AnimatePresence, motion } from 'motion/react';
import { useSafeReducedMotion } from '@/hooks/use-safe-reduced-motion';

import {
  demoProfile,
  demoSubjects,
  getDemoSubject,
  getSubjectProgress,
} from '@/lib/public/learning-dashboard/demo-data';

import type {
  DashboardLocale,
  SubjectId,
} from '@/lib/public/learning-dashboard/demo-data';

import {
  DashboardMetrics,
  DashboardProgress,
} from './dashboard-metrics';

interface StudentDashboardProps {
  locale: DashboardLocale;
  completed: readonly SubjectId[];
  onComplete: (subject: SubjectId) => void;
}

const subjectIcons = {
  mathematics: Calculator,
  english: BookOpen,
  hindi: Languages,
};

function LessonArtwork({
  subject,
  locale,
}: Readonly<{
  subject: SubjectId;
  locale: DashboardLocale;
}>) {
  const reducedMotion = useSafeReducedMotion();

  return (
    <svg
      viewBox="0 0 220 150"
      className="vv-dashboard-lesson-artwork"
      aria-hidden="true"
    >
      <circle
        cx={110}
        cy={75}
        r={61}
        fill="#ffffff"
        opacity={0.6}
      />

      {subject === 'mathematics' ? (
        <motion.g
          initial={false}
          animate={{
            rotate: reducedMotion
              ? 0
              : [0, -3, 3, 0],
          }}
          transition={{
            duration: 3,
            repeat: 0,
          }}
          style={{
            transformOrigin: '110px 75px',
          }}
        >
          <path
            d="M42 122 L110 24 L178 122 Z"
            fill="#c7d2fe"
            stroke="#4338ca"
            strokeWidth={2.5}
            strokeLinejoin="round"
          />

          <path
            d="M110 24 V122"
            stroke="#0f766e"
            strokeWidth={2}
            strokeDasharray="5 5"
          />

          <path
            d="M65 122 A23 23 0 0 0 55 103"
            fill="none"
            stroke="#4338ca"
            strokeWidth={2}
          />

          <path
            d="M155 122 A23 23 0 0 1 165 103"
            fill="none"
            stroke="#4338ca"
            strokeWidth={2}
          />

          {[
            [42, 122],
            [110, 24],
            [178, 122],
          ].map(([x, y], index) => (
            <circle
              key={index}
              cx={x}
              cy={y}
              r={4.5}
              fill="#4338ca"
            />
          ))}

          <text
            x={110}
            y={141}
            textAnchor="middle"
            fontSize={12}
            fill="#4338ca"
          >
            180°
          </text>
        </motion.g>
      ) : (
        <motion.g
          initial={{
            opacity: reducedMotion ? 1 : 0,
            y: reducedMotion ? 0 : 6,
          }}
          animate={{
            opacity: 1,
            y: 0,
          }}
        >
          <rect
            x={34}
            y={38}
            width={74}
            height={82}
            rx={9}
            fill="#ffffff"
            stroke="#cbd5e1"
          />

          <rect
            x={112}
            y={38}
            width={74}
            height={82}
            rx={9}
            fill="#ffffff"
            stroke="#cbd5e1"
          />

          <path
            d="M110 40 V119"
            stroke="#94a3b8"
            strokeWidth={2}
          />

          <text
            x={71}
            y={83}
            textAnchor="middle"
            fontSize={30}
            fontWeight={600}
            fill={
              subject === 'english'
                ? '#0f766e'
                : '#b45309'
            }
          >
            {subject === 'english' ? 'Aa' : 'अ'}
          </text>

          <text
            x={149}
            y={83}
            textAnchor="middle"
            fontSize={30}
            fontWeight={600}
            fill={
              subject === 'english'
                ? '#0f766e'
                : '#b45309'
            }
          >
            {subject === 'english' ? 'Bb' : 'क'}
          </text>

          <text
            x={110}
            y={138}
            textAnchor="middle"
            fontSize={11}
            fill="#64748b"
          >
            {locale === 'hi'
              ? 'भाषा सीखें'
              : 'Discover language'}
          </text>
        </motion.g>
      )}
    </svg>
  );
}

export function StudentDashboard({
  locale,
  completed,
  onComplete,
}: Readonly<StudentDashboardProps>) {
  const hi = locale === 'hi';

  const reducedMotion = useSafeReducedMotion();

  const [subjectId, setSubjectId] =
    useState<SubjectId>('mathematics');

  const [activityOpen, setActivityOpen] =
    useState(false);

  const [answer, setAnswer] =
    useState<number | null>(null);

  const [submitted, setSubmitted] =
    useState(false);

  const subject = getDemoSubject(subjectId);

  const isComplete =
    completed.includes(subjectId);

  const correct =
    submitted &&
    answer === subject.correctAnswer;

  function selectSubject(id: SubjectId) {
    setSubjectId(id);
    setActivityOpen(false);
    setAnswer(null);
    setSubmitted(false);
  }

  function checkAnswer() {
    if (answer === null || submitted) {
      return;
    }

    setSubmitted(true);

    if (answer === subject.correctAnswer) {
      onComplete(subjectId);
    }
  }

  function retryActivity() {
    setAnswer(null);
    setSubmitted(false);
  }

  return (
    <div className="vv-dashboard-content">
      <div className="vv-dashboard-welcome vv-dashboard-welcome-student">
        <div>
          <small>
            {hi
              ? 'आपकी सीखने की यात्रा'
              : 'YOUR LEARNING JOURNEY'}
          </small>

          <h3>
            {hi
              ? 'स्वागत है, आरव!'
              : 'Welcome back, Aarav!'}
          </h3>

          <p>
            {hi
              ? 'आज कुछ नया खोजें और अपने लक्ष्य की ओर बढ़ें।'
              : 'Discover something new and move closer to your learning goals.'}
          </p>

          <span className="vv-dashboard-streak">
            <Flame
              size={17}
              aria-hidden="true"
            />

            {demoProfile.streak}
            {' '}
            {hi
              ? 'दिन लगातार अध्ययन'
              : 'day learning streak'}
          </span>
        </div>

        <svg
          viewBox="0 0 180 125"
          className="vv-dashboard-welcome-art"
          aria-hidden="true"
        >
          <ellipse
            cx={90}
            cy={110}
            rx={70}
            ry={9}
            fill="#c7d2fe"
          />

          <circle
            cx={90}
            cy={55}
            r={40}
            fill="#e0e7ff"
          />

          <motion.g
            initial={false}
            animate={{
              y: reducedMotion
                ? 0
                : [0, -6, 0],
            }}
            transition={{
              duration: 2.8,
              repeat: 1,
              ease: 'easeInOut',
            }}
          >
            <path
              d="M90 48 Q57 30 27 43 V94 Q57 82 90 99 Q123 82 153 94 V43 Q123 30 90 48Z"
              fill="#ffffff"
              stroke="#818cf8"
              strokeWidth={2}
            />

            <path
              d="M90 48 V99"
              stroke="#818cf8"
              strokeWidth={2}
            />

            {[56, 66, 76].map((y) => (
              <g
                key={y}
                stroke="#c7d2fe"
                strokeWidth={2}
                strokeLinecap="round"
              >
                <path
                  d={
                    'M40 ' + y +
                    ' Q58 ' + (y - 5) +
                    ' 78 ' + (y + 4)
                  }
                  fill="none"
                />

                <path
                  d={
                    'M102 ' + (y + 4) +
                    ' Q122 ' + (y - 5) +
                    ' 140 ' + y
                  }
                  fill="none"
                />
              </g>
            ))}
          </motion.g>

          <path
            d="M90 7 L94 18 L105 22 L94 26 L90 37 L86 26 L75 22 L86 18Z"
            fill="#f59e0b"
          />

          <circle
            cx={155}
            cy={21}
            r={5}
            fill="#2dd4bf"
          />

          <circle
            cx={27}
            cy={25}
            r={4}
            fill="#818cf8"
          />
        </svg>
      </div>

      <DashboardMetrics
        metrics={[
          {
            label: hi
              ? 'पूर्ण गतिविधियाँ'
              : 'Completed activities',
            value: String(
              demoProfile.completedLessons +
              completed.length,
            ),
            icon: BookOpen,
            color: '#4338ca',
            background: '#eef2ff',
          },
          {
            label: hi
              ? 'अध्ययन समय'
              : 'Learning time',
            value: hi ? '4.5 घंटे' : '4.5 hrs',
            icon: Clock3,
            color: '#0f766e',
            background: '#f0fdfa',
          },
          {
            label: hi
              ? 'अभ्यास स्कोर'
              : 'Practice score',
            value:
              demoProfile.practiceScore + '%',
            icon: Target,
            color: '#b45309',
            background: '#fffbeb',
          },
        ]}
      />

      <article className="vv-dashboard-panel">
        <div className="vv-dashboard-panel-heading">
          <div>
            <h4>
              {hi
                ? 'अपना विषय चुनें'
                : 'Choose your subject'}
            </h4>

            <p>
              {hi
                ? 'कक्षा 7 · नमूना गतिविधियाँ'
                : 'Class 7 · Sample learning activities'}
            </p>
          </div>
        </div>

        <div
          className="vv-dashboard-subject-buttons"
          role="group"
          aria-label={
            hi
              ? 'विषय चुनें'
              : 'Choose subject'
          }
        >
          {demoSubjects.map((item) => {
            const Icon =
              subjectIcons[item.id];

            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={
                  item.id === subjectId
                }
                onClick={() =>
                  selectSubject(item.id)
                }
              >
                <Icon
                  size={17}
                  aria-hidden="true"
                />

                {item.name[locale]}

                {completed.includes(item.id) && (
                  <CheckCircle2
                    size={14}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={subjectId}
            className="vv-dashboard-lesson"
            initial={{
              opacity: reducedMotion ? 1 : 0,
              y: reducedMotion ? 0 : 5,
            }}
            animate={{
              opacity: 1,
              y: 0,
            }}
            exit={{
              opacity: reducedMotion ? 1 : 0,
            }}
            transition={{
              duration: reducedMotion ? 0 : 0.2,
            }}
          >
            <div
              className="vv-dashboard-lesson-visual"
              style={{
                background: subject.background,
              }}
            >
              <LessonArtwork
                subject={subjectId}
                locale={locale}
              />
            </div>

            <div className="vv-dashboard-lesson-content">
              <small>
                {hi
                  ? 'सीखना जारी रखें'
                  : 'CONTINUE LEARNING'}
              </small>

              <h5>
                {subject.lesson[locale]}
              </h5>

              <p>
                {subject.description[locale]}
              </p>

              <DashboardProgress
                value={
                  getSubjectProgress(
                    subject,
                    completed,
                  )
                }
                label={
                  subject.name[locale] +
                  (hi ? ' प्रगति' : ' progress')
                }
                color={subject.color}
              />

              <button
                type="button"
                className="vv-dashboard-primary-button"
                aria-expanded={activityOpen}
                onClick={() =>
                  setActivityOpen(
                    (value) => !value,
                  )
                }
              >
                {activityOpen
                  ? hi
                    ? 'गतिविधि बंद करें'
                    : 'Close activity'
                  : isComplete
                    ? hi
                      ? 'फिर अभ्यास करें'
                      : 'Practice again'
                    : hi
                      ? 'गतिविधि शुरू करें'
                      : 'Start sample activity'}

                <ArrowRight
                  size={16}
                  aria-hidden="true"
                />
              </button>
            </div>
          </motion.div>
        </AnimatePresence>

        {activityOpen && (
          <div className="vv-dashboard-activity">
            <fieldset>
              <legend>
                {subject.question[locale]}
              </legend>

              {subject.options.map(
                (option, index) => (
                  <label
                    key={index}
                    className="vv-dashboard-answer"
                    data-selected={
                      answer === index
                    }
                  >
                    <input
                      type="radio"
                      name="vv-student-demo-answer"
                      checked={answer === index}
                      disabled={submitted}
                      onChange={() =>
                        setAnswer(index)
                      }
                    />

                    <span>
                      {option[locale]}
                    </span>
                  </label>
                ),
              )}
            </fieldset>

            {!submitted ? (
              <button
                type="button"
                className="vv-dashboard-primary-button"
                disabled={answer === null}
                onClick={checkAnswer}
              >
                {hi
                  ? 'उत्तर जाँचें'
                  : 'Check answer'}
              </button>
            ) : (
              <div
                className="vv-dashboard-feedback"
                data-correct={correct}
                role="status"
              >
                <strong>
                  {correct
                    ? hi
                      ? 'सही उत्तर!'
                      : 'Correct answer!'
                    : hi
                      ? 'फिर प्रयास करें'
                      : 'Not quite. Try again.'}
                </strong>

                <p>
                  {subject.explanation[locale]}
                </p>

                {!correct && (
                  <button
                    type="button"
                    onClick={retryActivity}
                  >
                    {hi
                      ? 'दोबारा प्रयास करें'
                      : 'Try again'}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </article>

      <article className="vv-dashboard-achievement">
        <span className="vv-dashboard-award-icon">
          <Award
            size={30}
            aria-hidden="true"
          />
        </span>

        <div>
          <h4>
            {completed.length === 3
              ? hi
                ? 'खोज चैंपियन'
                : 'Discovery champion'
              : hi
                ? 'जिज्ञासु खोजकर्ता'
                : 'Curious explorer'}
          </h4>

          <p>
            {hi
              ? 'तीन नमूना गतिविधियाँ पूरी करें।'
              : 'Complete all three sample activities.'}
          </p>

          <DashboardProgress
            value={
              Math.round(
                completed.length / 3 * 100,
              )
            }
            label={
              hi
                ? 'गतिविधि लक्ष्य'
                : 'Activity goal'
            }
            color="#b45309"
          />
        </div>

        <strong>
          {completed.length}/3
        </strong>
      </article>

      <Link
        href="/register"
        className="vv-dashboard-text-link"
      >
        {hi
          ? 'अपनी सीखने की यात्रा शुरू करें'
          : 'Start your own learning journey'}

        <ArrowRight
          size={16}
          aria-hidden="true"
        />
      </Link>
    </div>
  );
}
