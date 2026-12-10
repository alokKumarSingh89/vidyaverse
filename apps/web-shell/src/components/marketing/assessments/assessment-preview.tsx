'use client';

import {
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Flag,
  RotateCcw,
  Target,
  XCircle,
} from 'lucide-react';

import { motion } from 'motion/react';
import { useSafeReducedMotion } from '@/hooks/use-safe-reduced-motion';

import type {
  AssessmentAnswers,
  AssessmentLocale,
  AssessmentQuestion,
} from '@/lib/public/assessments/contracts';

import {
  calculateAssessmentResult,
  formatAssessmentTime,
  remainingSeconds,
} from '@/lib/public/assessments/assessment-engine';

import {
  sampleAssessment,
} from '@/lib/public/assessments/fixtures';

type Stage = 'intro' | 'exam' | 'result';

type SubmissionReason = 'manual' | 'timeout';

const assessment = sampleAssessment;

const questions = assessment.questions;

function QuestionVisual({
  question,
  locale,
}: Readonly<{
  question: AssessmentQuestion;
  locale: AssessmentLocale;
}>) {
  const hi = locale === 'hi';

  if (question.visual === 'triangle') {
    return (
      <div className="vv-exam-question-visual">
        <svg
          viewBox="0 0 320 160"
          role="img"
          aria-label={
            hi
              ? '8 सेमी आधार और 6 सेमी ऊँचाई वाला त्रिभुज'
              : 'Triangle with base 8 cm and height 6 cm'
          }
        >
          <path
            d="M70 128 L250 128 L70 24 Z"
            fill="#eef2ff"
            stroke="#4338ca"
            strokeWidth={2.5}
            strokeLinejoin="round"
          />

          <path
            d="M70 114 H84 V128"
            fill="none"
            stroke="#4338ca"
            strokeWidth={1.5}
          />

          <text
            x={160}
            y={149}
            textAnchor="middle"
            fontSize={13}
            fill="#475569"
          >
            {hi ? '8 सेमी' : '8 cm'}
          </text>

          <text
            x={54}
            y={80}
            textAnchor="end"
            fontSize={13}
            fill="#475569"
          >
            {hi ? '6 सेमी' : '6 cm'}
          </text>
        </svg>
      </div>
    );
  }

  if (question.visual === 'fraction') {
    return (
      <div className="vv-exam-question-visual">
        <svg
          viewBox="0 0 320 120"
          role="img"
          aria-label={
            hi
              ? 'आधा भरा हुआ वृत्त'
              : 'A circle with one half shaded'
          }
        >
          <circle
            cx={160}
            cy={60}
            r={48}
            fill="#f1f5f9"
            stroke="#4338ca"
            strokeWidth={2}
          />

          <path
            d="M160 12 A48 48 0 0 0 160 108 Z"
            fill="#818cf8"
            stroke="#4338ca"
            strokeWidth={2}
          />
        </svg>
      </div>
    );
  }

  return null;
}

export function AssessmentPreview({
  locale,
}: Readonly<{
  locale: AssessmentLocale;
}>) {
  const hi = locale === 'hi';

  const reducedMotion = useSafeReducedMotion();

  const headingRef =
    useRef<HTMLHeadingElement>(null);

  const [stage, setStage] =
    useState<Stage>('intro');

  const [current, setCurrent] = useState(0);

  const [answers, setAnswers] =
    useState<AssessmentAnswers>({});

  const [marked, setMarked] =
    useState<string[]>([]);

  const [deadline, setDeadline] =
    useState<number | null>(null);

  const [seconds, setSeconds] =
    useState(assessment.durationSeconds);

  const [confirm, setConfirm] = useState(false);

  const [reason, setReason] =
    useState<SubmissionReason>('manual');

  const [review, setReview] = useState(false);

  const question = questions[current];

  const result = calculateAssessmentResult(
    assessment,
    answers,
  );

  useEffect(() => {
    if (stage !== 'exam' || deadline === null) {
      return;
    }

    function tick() {
      const remaining = remainingSeconds(
        deadline as number,
        Date.now(),
      );

      setSeconds(remaining);

      if (remaining === 0) {
        setReason('timeout');
        setConfirm(false);
        setStage('result');
      }
    }

    const interval = window.setInterval(
      tick,
      250,
    );

    document.addEventListener(
      'visibilitychange',
      tick,
    );

    return () => {
      window.clearInterval(interval);

      document.removeEventListener(
        'visibilitychange',
        tick,
      );
    };
  }, [stage, deadline]);

  function startExam() {
    setAnswers({});
    setMarked([]);
    setCurrent(0);
    setReview(false);
    setConfirm(false);
    setReason('manual');
    setSeconds(assessment.durationSeconds);

    setDeadline(
      Date.now() +
        assessment.durationSeconds * 1000,
    );

    setStage('exam');
  }

  function submitExam(now: number) {
    const expired =
      deadline !== null &&
      remainingSeconds(
        deadline,
        now,
      ) === 0;

    setReason(expired ? 'timeout' : 'manual');
    setConfirm(false);
    setStage('result');
  }

  function selectAnswer(index: number, now: number) {
    if (stage !== 'exam' || confirm) return;

    if (
      deadline !== null &&
      remainingSeconds(deadline, now) === 0
    ) {
      submitExam(now);
      return;
    }

    setAnswers((previous) => ({
      ...previous,
      [question.id]: index,
    }));
  }

  function clearAnswer() {
    if (confirm) return;

    setAnswers((previous) => {
      const next = { ...previous };

      delete next[question.id];

      return next;
    });
  }

  function toggleReview() {
    setMarked((previous) =>
      previous.includes(question.id)
        ? previous.filter(
            (id) => id !== question.id,
          )
        : [...previous, question.id],
    );
  }

  function navigate(index: number) {
    if (confirm) return;

    if (index < 0 || index >= questions.length) {
      return;
    }

    setCurrent(index);
  }

  const progress =
    result.attempted / result.total * 100;

  const circumference = 2 * Math.PI * 65;

  return (
    <section
      id="assessments"
      className="vv-marketing-container vv-marketing-section vv-assessment-section"
      aria-labelledby="vv-assessment-heading"
    >
      <div className="vv-exam-heading">
        <p className="vv-exam-eyebrow">
          <ClipboardCheck
            size={15}
            aria-hidden="true"
          />

          {hi
            ? 'अभ्यास और मूल्यांकन'
            : 'Practice. Assess. Improve.'}
        </p>

        <h2
          id="vv-assessment-heading"
          ref={headingRef}
        >
          {hi
            ? 'अपनी समझ को परखें।'
            : 'Turn understanding into confidence.'}
        </h2>

        <p>
          {hi
            ? 'दृश्य प्रश्नों, अभ्यास परीक्षाओं और परिणामों से अपनी प्रगति समझें।'
            : 'Experience visual questions, timed assessments and meaningful feedback in an interactive sample exam.'}
        </p>
      </div>

      <div className="vv-exam-shell">
        <header className="vv-exam-topbar">
          <div className="vv-exam-brand">
            <span className="vv-exam-brand-icon">
              <ClipboardCheck
                size={22}
                aria-hidden="true"
              />
            </span>

            <div>
              <strong>
                {hi
                  ? 'विड्यावर्स मूल्यांकन'
                  : 'VidyaVerse Assessment'}
              </strong>

              <small>
                {assessment.title[locale]}
                {' · '}
                {hi ? 'कक्षा 6–8' : 'Classes 6–8'}
              </small>
            </div>
          </div>

          {stage === 'exam' ? (
            <div
              className="vv-exam-timer"
              data-warning={seconds <= 60}
              role="timer"
              aria-live="off"
            >
              <Clock
                size={17}
                aria-hidden="true"
              />

              <span>
                {formatAssessmentTime(seconds)}
              </span>
            </div>
          ) : (
            <span className="vv-exam-demo-label">
              {hi ? 'उदाहरण परीक्षा' : 'Sample assessment'}
            </span>
          )}
        </header>

        {stage === 'intro' && (
          <div className="vv-exam-intro">
            <div className="vv-exam-intro-copy">
              <span className="vv-exam-intro-label">
                {hi
                  ? 'इंटरैक्टिव डेमो'
                  : 'Interactive product demo'}
              </span>

              <h3>
                {hi
                  ? 'क्या आप तैयार हैं?'
                  : 'Ready for a learning challenge?'}
              </h3>

              <p>
                {hi
                  ? 'गणित, अंग्रेज़ी और हिंदी के पाँच प्रश्न हल करें। परिणाम और व्याख्या तुरंत देखें।'
                  : 'Try five questions across Mathematics, English and Hindi, then explore your results and answer explanations.'}
              </p>

              <div className="vv-exam-intro-stats">
                <div>
                  <strong>{questions.length}</strong>
                  <small>
                    {hi ? 'प्रश्न' : 'Questions'}
                  </small>
                </div>

                <div>
                  <strong>5</strong>
                  <small>
                    {hi ? 'मिनट' : 'Minutes'}
                  </small>
                </div>

                <div>
                  <strong>3</strong>
                  <small>
                    {hi ? 'विषय' : 'Subjects'}
                  </small>
                </div>
              </div>

              <button
                type="button"
                className="vv-exam-primary"
                onClick={startExam}
              >
                {hi
                  ? 'उदाहरण परीक्षा शुरू करें'
                  : 'Start sample assessment'}

                <ArrowRight
                  size={17}
                  aria-hidden="true"
                />
              </button>

              <small className="vv-exam-muted">
                {hi
                  ? 'पंजीकरण आवश्यक नहीं। परिणाम सहेजे नहीं जाते।'
                  : 'No registration required. Results are not saved.'}
              </small>
            </div>

            <div
              className="vv-exam-intro-art"
              aria-hidden="true"
            >
              <div className="vv-exam-art-grid" />

              <motion.div
                className="vv-exam-art-paper"
                initial={false}
                animate={{
                  y: reducedMotion ? 0 : [0, -8, 0],
                }}
                transition={{
                  duration: 3.5,
                  repeat: reducedMotion ? 0 : 1,
                  ease: 'easeInOut',
                }}
              >
                <div className="vv-exam-art-paper-head">
                  <ClipboardCheck size={24} />
                  <span />
                </div>

                {[0, 1, 2].map((index) => (
                  <div
                    key={index}
                    className="vv-exam-art-row"
                  >
                    <CheckCircle2 size={21} />

                    <div>
                      <span />
                      <span />
                    </div>
                  </div>
                ))}
              </motion.div>

              <div className="vv-exam-art-target">
                <Target size={38} />
              </div>

              <div className="vv-exam-art-clock">
                <Clock size={26} />
              </div>
            </div>
          </div>
        )}

        {stage === 'exam' && (
          <div className="vv-exam-layout">
            <aside className="vv-exam-sidebar">
              <h3>
                {hi
                  ? 'प्रश्न नेविगेटर'
                  : 'Question navigator'}
              </h3>

              <div className="vv-exam-progress-copy">
                <span>
                  {hi ? 'उत्तर दिए' : 'Answered'}
                </span>

                <strong>
                  {result.attempted}/{result.total}
                </strong>
              </div>

              <div
                className="vv-exam-progress"
                role="progressbar"
                aria-label={
                  hi
                    ? 'परीक्षा प्रगति'
                    : 'Assessment progress'
                }
                aria-valuemin={0}
                aria-valuemax={result.total}
                aria-valuenow={result.attempted}
              >
                <motion.span
                  initial={false}
                  animate={{
                    width: progress + '%',
                  }}
                  transition={{
                    duration: reducedMotion ? 0 : 0.3,
                  }}
                />
              </div>

              <div className="vv-exam-navigator">
                {questions.map((item, index) => {
                  const answered =
                    answers[item.id] !== undefined;

                  const flagged =
                    marked.includes(item.id);

                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={confirm}
                      aria-current={
                        current === index
                          ? 'step'
                          : undefined
                      }
                      aria-label={
                        (hi ? 'प्रश्न ' : 'Question ') +
                        (index + 1) +
                        (answered
                          ? hi
                            ? ', उत्तर दिया'
                            : ', answered'
                          : '') +
                        (flagged
                          ? hi
                            ? ', समीक्षा हेतु'
                            : ', marked for review'
                          : '')
                      }
                      data-answered={answered}
                      data-marked={flagged}
                      onClick={() => navigate(index)}
                    >
                      {index + 1}

                      {flagged && (
                        <Flag
                          size={10}
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="vv-exam-legend">
                <span>
                  <i data-state="answered" />
                  {hi ? 'उत्तर दिया' : 'Answered'}
                </span>

                <span>
                  <i data-state="unanswered" />
                  {hi ? 'अनुत्तरित' : 'Unanswered'}
                </span>

                <span>
                  <i data-state="marked" />
                  {hi ? 'समीक्षा हेतु' : 'Marked for review'}
                </span>
              </div>

              <button
                type="button"
                className="vv-exam-primary"
                disabled={confirm}
                onClick={() => setConfirm(true)}
              >
                {hi
                  ? 'परीक्षा जमा करें'
                  : 'Submit assessment'}
              </button>
            </aside>

            <div className="vv-exam-main">
              {confirm ? (
                <div className="vv-exam-confirm">
                  <ClipboardCheck
                    size={36}
                    aria-hidden="true"
                  />

                  <h3>
                    {hi
                      ? 'परीक्षा जमा करें?'
                      : 'Submit your assessment?'}
                  </h3>

                  <p>
                    {hi
                      ? 'जमा करने के बाद उत्तर नहीं बदले जा सकते।'
                      : 'You cannot change answers after submission.'}
                  </p>

                  <div className="vv-exam-confirm-stats">
                    <span>
                      {hi ? 'उत्तर दिए: ' : 'Answered: '}
                      {result.attempted}
                    </span>

                    <span>
                      {hi ? 'अनुत्तरित: ' : 'Unanswered: '}
                      {result.unanswered}
                    </span>

                    <span>
                      {hi ? 'समीक्षा हेतु: ' : 'Marked: '}
                      {marked.length}
                    </span>
                  </div>

                  <div className="vv-exam-actions">
                    <button
                      type="button"
                      className="vv-exam-secondary"
                      onClick={() => setConfirm(false)}
                    >
                      {hi
                        ? 'परीक्षा जारी रखें'
                        : 'Continue assessment'}
                    </button>

                    <button
                      type="button"
                      className="vv-exam-primary"
                      onClick={() => submitExam(Date.now())}
                    >
                      {hi
                        ? 'जमा करें'
                        : 'Confirm submission'}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <motion.div
                    key={question.id}
                    className="vv-exam-question"
                    initial={{
                      opacity: reducedMotion ? 1 : 0,
                      y: reducedMotion ? 0 : 6,
                    }}
                    animate={{
                      opacity: 1,
                      y: 0,
                    }}
                    transition={{
                      duration: reducedMotion ? 0 : 0.22,
                    }}
                  >
                    <div className="vv-exam-question-meta">
                      <span>
                        {hi ? 'प्रश्न' : 'Question'}
                        {' '}
                        {current + 1}
                        {' / '}
                        {questions.length}
                      </span>

                      <span>
                        {hi ? '1 अंक' : '1 mark'}
                      </span>
                    </div>

                    <h3>
                      {question.prompt[locale]}
                    </h3>

                    <QuestionVisual
                      question={question}
                      locale={locale}
                    />

                    <div
                      className="vv-exam-options"
                      role="group"
                      aria-label={
                        hi ? 'उत्तर विकल्प' : 'Answer options'
                      }
                    >
                      {question.options.map(
                        (option, index) => (
                          <button
                            key={index}
                            type="button"
                            aria-pressed={
                              answers[question.id] === index
                            }
                            onClick={() =>
                              selectAnswer(index, Date.now())
                            }
                          >
                            <span className="vv-exam-option-letter">
                              {String.fromCharCode(65 + index)}
                            </span>

                            <span>{option[locale]}</span>

                            {answers[question.id] === index && (
                              <CheckCircle2
                                size={19}
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        ),
                      )}
                    </div>

                    <div className="vv-exam-question-tools">
                      <button
                        type="button"
                        className="vv-exam-text-button"
                        aria-pressed={
                          marked.includes(question.id)
                        }
                        onClick={toggleReview}
                      >
                        <Flag
                          size={15}
                          aria-hidden="true"
                        />

                        {marked.includes(question.id)
                          ? hi
                            ? 'समीक्षा चिह्न हटाएँ'
                            : 'Unmark review'
                          : hi
                            ? 'समीक्षा हेतु चिह्नित करें'
                            : 'Mark for review'}
                      </button>

                      <button
                        type="button"
                        className="vv-exam-text-button"
                        disabled={
                          answers[question.id] === undefined
                        }
                        onClick={clearAnswer}
                      >
                        {hi
                          ? 'उत्तर हटाएँ'
                          : 'Clear answer'}
                      </button>
                    </div>
                  </motion.div>

                  <div className="vv-exam-actions">
                    <button
                      type="button"
                      className="vv-exam-secondary"
                      disabled={current === 0}
                      onClick={() => navigate(current - 1)}
                    >
                      <ArrowLeft
                        size={16}
                        aria-hidden="true"
                      />

                      {hi ? 'पिछला' : 'Previous'}
                    </button>

                    <button
                      type="button"
                      className="vv-exam-primary"
                      onClick={() => {
                        if (
                          current === questions.length - 1
                        ) {
                          setConfirm(true);
                        } else {
                          navigate(current + 1);
                        }
                      }}
                    >
                      {current === questions.length - 1
                        ? hi
                          ? 'जमा करें'
                          : 'Submit assessment'
                        : hi
                          ? 'अगला प्रश्न'
                          : 'Next question'}

                      <ArrowRight
                        size={16}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {stage === 'result' && (
          <div className="vv-exam-results">
            <div
              className="vv-exam-result-heading"
              role="status"
            >
              <CheckCircle2
                size={24}
                aria-hidden="true"
              />

              <h3>
                {hi
                  ? 'परीक्षा पूरी हुई'
                  : 'Assessment completed'}
              </h3>

              <p>
                {reason === 'timeout'
                  ? hi
                    ? 'समय समाप्त होने पर परीक्षा स्वतः जमा हुई।'
                    : 'Your assessment was submitted when time expired.'
                  : hi
                    ? 'अपने परिणाम और उत्तरों की समीक्षा करें।'
                    : 'Explore your results and review the explanations.'}
              </p>
            </div>

            <div className="vv-exam-result-grid">
              <div className="vv-exam-score-card">
                <svg
                  viewBox="0 0 180 180"
                  role="img"
                  aria-label={
                    (hi ? 'स्कोर ' : 'Score ') +
                    result.percentage +
                    '%'
                  }
                >
                  <circle
                    cx={90}
                    cy={90}
                    r={65}
                    stroke="#e2e8f0"
                    strokeWidth={12}
                    fill="none"
                  />

                  <motion.circle
                    cx={90}
                    cy={90}
                    r={65}
                    stroke="#4338ca"
                    strokeWidth={12}
                    strokeLinecap="round"
                    fill="none"
                    transform="rotate(-90 90 90)"
                    strokeDasharray={circumference}
                    initial={{
                      strokeDashoffset: reducedMotion
                        ? circumference *
                          (1 - result.percentage / 100)
                        : circumference,
                    }}
                    animate={{
                      strokeDashoffset:
                        circumference *
                        (1 - result.percentage / 100),
                    }}
                    transition={{
                      duration: reducedMotion ? 0 : 0.9,
                    }}
                  />

                  <text
                    x={90}
                    y={91}
                    textAnchor="middle"
                    fontSize={32}
                    fontWeight={700}
                    fill="#172033"
                  >
                    {result.percentage}%
                  </text>

                  <text
                    x={90}
                    y={112}
                    textAnchor="middle"
                    fontSize={12}
                    fill="#64748b"
                  >
                    {hi ? 'कुल स्कोर' : 'Final score'}
                  </text>
                </svg>
              </div>

              <div className="vv-exam-result-metrics">
                {[
                  {
                    label: hi ? 'सही' : 'Correct',
                    value: result.correct,
                    kind: 'correct',
                  },
                  {
                    label: hi ? 'गलत' : 'Incorrect',
                    value: result.incorrect,
                    kind: 'incorrect',
                  },
                  {
                    label: hi ? 'अनुत्तरित' : 'Unanswered',
                    value: result.unanswered,
                    kind: 'neutral',
                  },
                  {
                    label: hi ? 'सटीकता' : 'Accuracy',
                    value:
                      result.accuracy === null
                        ? '—'
                        : result.accuracy + '%',
                    kind: 'primary',
                  },
                ].map((item) => (
                  <div
                    key={item.kind}
                    data-kind={item.kind}
                  >
                    <strong>{item.value}</strong>
                    <small>{item.label}</small>
                  </div>
                ))}
              </div>
            </div>

            <div className="vv-exam-result-actions">
              <button
                type="button"
                className="vv-exam-secondary"
                aria-expanded={review}
                onClick={() =>
                  setReview((value) => !value)
                }
              >
                {review
                  ? hi
                    ? 'समीक्षा छिपाएँ'
                    : 'Hide answer review'
                  : hi
                    ? 'उत्तर देखें'
                    : 'Review answers'}
              </button>

              <button
                type="button"
                className="vv-exam-primary"
                onClick={startExam}
              >
                <RotateCcw
                  size={16}
                  aria-hidden="true"
                />

                {hi
                  ? 'फिर परीक्षा दें'
                  : 'Retake assessment'}
              </button>
            </div>

            {review && (
              <div className="vv-exam-answer-review">
                {questions.map((item, index) => {
                  const selected = answers[item.id];

                  const correct =
                    selected === item.correctIndex;

                  return (
                    <article key={item.id}>
                      <div className="vv-exam-review-title">
                        {correct ? (
                          <CheckCircle2
                            size={19}
                            aria-hidden="true"
                            className="vv-exam-correct-icon"
                          />
                        ) : (
                          <XCircle
                            size={19}
                            aria-hidden="true"
                            className="vv-exam-neutral-icon"
                          />
                        )}

                        <h4>
                          {index + 1}. {item.prompt[locale]}
                        </h4>
                      </div>

                      <p>
                        {hi
                          ? 'आपका उत्तर: '
                          : 'Your answer: '}

                        {selected === undefined
                          ? hi
                            ? 'अनुत्तरित'
                            : 'Not answered'
                          : item.options[selected]?.[locale]}
                      </p>

                      <p className="vv-exam-review-correct">
                        {hi
                          ? 'सही उत्तर: '
                          : 'Correct answer: '}

                        {item.options[item.correctIndex][locale]}
                      </p>

                      <p>
                        {item.explanation[locale]}
                      </p>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <footer className="vv-exam-footer">
          {hi
            ? 'यह स्थानीय शैक्षिक डेमो है। कोई वास्तविक परीक्षा रिकॉर्ड नहीं बनाया जाता।'
            : 'Local educational demonstration. No official examination record is created.'}
        </footer>
      </div>
    </section>
  );
}
