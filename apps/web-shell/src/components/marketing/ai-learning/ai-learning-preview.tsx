'use client';

import {
  useEffect,
  useState,
} from 'react';

import {
  Atom,
  BookOpen,
  Calculator,
  CheckCircle2,
  ChevronRight,
  CircleHelp,
  GraduationCap,
  Layers,
  Maximize,
  Minimize,
  Orbit,
  RotateCcw,
  Sparkles,
} from 'lucide-react';

import { AnimatePresence, motion } from 'motion/react';
import { useSafeReducedMotion } from '@/hooks/use-safe-reduced-motion';

import type {
  ConceptId,
  LearningLanguage,
} from '@/lib/public/ai-learning/contracts';

import {
  mockLearningPreviewProvider,
} from '@/lib/public/ai-learning/mock-provider';

import { ConceptVisual } from './concept-visual';

type LearningMode =
  | 'explain'
  | 'visualize'
  | 'practice';

const provider = mockLearningPreviewProvider;

const icons = {
  fractions: Calculator,
  water: Atom,
  earth: Orbit,
  nouns: BookOpen,
};

const learningModes = [
  {
    id: 'explain',
    en: 'Explain',
    hi: 'समझें',
    Icon: BookOpen,
  },
  {
    id: 'visualize',
    en: 'Visualize',
    hi: 'देखें',
    Icon: Layers,
  },
  {
    id: 'practice',
    en: 'Practice',
    hi: 'अभ्यास',
    Icon: GraduationCap,
  },
] as const;

export function AiLearningPreview({
  locale,
}: Readonly<{
  locale: LearningLanguage;
}>) {
  const hi = locale === 'hi';

  const reducedMotion = useSafeReducedMotion();

  const [conceptId, setConceptId] =
    useState<ConceptId>('fractions');

  const [mode, setMode] =
    useState<LearningMode>('visualize');

  const [answer, setAnswer] =
    useState<number | null>(null);

  const [step, setStep] = useState(0);

  const [typing, setTyping] = useState(false);

  const [revision, setRevision] = useState(0);

  const [expanded, setExpanded] = useState(false);

  const concepts = provider.listConcepts();

  const concept = provider.getConcept(conceptId);

  const correct =
    answer === concept.practice.correctIndex;

  useEffect(() => {
    if (!typing) return;

    const timeout = window.setTimeout(
      () => setTyping(false),
      reducedMotion ? 0 : 650,
    );

    return () => window.clearTimeout(timeout);
  }, [typing, conceptId, revision, reducedMotion]);

  function selectConcept(id: ConceptId) {
    if (id === conceptId) return;

    setConceptId(id);
    setAnswer(null);
    setStep(0);
    setMode('visualize');
    setTyping(reducedMotion !== true);
    setRevision((previous) => previous + 1);
  }

  function resetSession() {
    setConceptId('fractions');
    setMode('visualize');
    setAnswer(null);
    setStep(0);
    setTyping(false);
    setRevision((previous) => previous + 1);
  }

  return (
    <section
      id="ai-learning"
      aria-labelledby="ai-learning-heading"
      className="vv-marketing-container vv-marketing-section vv-ai-section"
    >
      <div className="vv-ai-heading">
        <p className="vv-ai-eyebrow">
          <Sparkles size={15} aria-hidden="true" />

          {hi
            ? 'व्यक्तिगत शिक्षा का अनुभव'
            : 'A more personal way to learn'}
        </p>

        <h2 id="ai-learning-heading">
          {hi
            ? 'आपका एआई शिक्षा साथी।'
            : 'Meet your AI learning companion.'}
        </h2>

        <p>
          {hi
            ? 'प्रश्न पूछने, अवधारणाओं को देखने और अपनी गति से अभ्यास करने का अनुभव लें।'
            : 'Explore explanations, interact with visual concepts and practise what you have learned, all in one workspace.'}
        </p>
      </div>

      <div
        className={
          'vv-ai-workspace' +
          (expanded ? ' is-expanded' : '')
        }
      >
        <header className="vv-ai-topbar">
          <div className="vv-ai-brand">
            <span className="vv-ai-brand-icon">
              <Sparkles
                size={21}
                aria-hidden="true"
              />
            </span>

            <div>
              <strong>
                {hi
                  ? 'विड्यावर्स शिक्षा साथी'
                  : 'VidyaVerse Companion'}
              </strong>

              <small>
                {hi
                  ? 'पूर्वलिखित उदाहरण, लाइव एआई नहीं।'
                  : 'Scripted preview · not live AI'}
              </small>
            </div>
          </div>

          <div className="vv-ai-topbar-actions">
            <button
              type="button"
              className="vv-ai-icon-button"
              aria-label={
                hi ? 'सत्र रीसेट करें' : 'Reset session'
              }
              title={
                hi ? 'सत्र रीसेट करें' : 'Reset session'
              }
              onClick={resetSession}
            >
              <RotateCcw
                size={17}
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              className="vv-ai-icon-button"
              aria-expanded={expanded}
              aria-label={
                expanded
                  ? hi ? 'छोटा करें' : 'Compact workspace'
                  : hi ? 'बड़ा करें' : 'Expand workspace'
              }
              onClick={() =>
                setExpanded((value) => !value)
              }
            >
              {expanded ? (
                <Minimize
                  size={17}
                  aria-hidden="true"
                />
              ) : (
                <Maximize
                  size={17}
                  aria-hidden="true"
                />
              )}
            </button>
          </div>
        </header>

        <div className="vv-ai-layout">
          <aside className="vv-ai-sidebar">
            <p className="vv-ai-small-heading">
              {hi
                ? 'एक विषय चुनें'
                : 'Explore a subject'}
            </p>

            <div
              className="vv-ai-subjects"
              role="group"
              aria-label={
                hi ? 'विषय' : 'Learning subjects'
              }
            >
              {concepts.map((item) => {
                const Icon = icons[item.id];

                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={
                      conceptId === item.id
                    }
                    onClick={() =>
                      selectConcept(item.id)
                    }
                  >
                    <span className="vv-ai-subject-icon">
                      <Icon
                        size={19}
                        aria-hidden="true"
                      />
                    </span>

                    <span className="vv-ai-subject-copy">
                      <strong>
                        {item.subject[locale]}
                      </strong>

                      <small>
                        {item.title[locale]}
                      </small>
                    </span>

                    <ChevronRight
                      size={15}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>

            <div className="vv-ai-sidebar-note">
              <CircleHelp
                size={18}
                aria-hidden="true"
              />

              <p>
                {hi
                  ? 'ये शिक्षा के उदाहरण हैं। वास्तविक एआई सहायता बाद में उपलब्ध होगी।'
                  : 'Try these sample concepts. Live AI assistance will be introduced in a later phase.'}
              </p>
            </div>
          </aside>

          <div className="vv-ai-conversation">
            <div className="vv-ai-conversation-heading">
              <span className="vv-ai-small-heading">
                {hi ? 'शिक्षा सत्र' : 'Learning session'}
              </span>

              <span className="vv-ai-session-indicator">
                <i aria-hidden="true" />

                {hi ? 'डेमो' : 'Demo'}
              </span>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={conceptId + '-' + revision}
                className="vv-ai-message-list"
                initial={{
                  opacity: reducedMotion ? 1 : 0,
                  y: reducedMotion ? 0 : 8,
                }}
                animate={{
                  opacity: 1,
                  y: 0,
                }}
                exit={{
                  opacity: reducedMotion ? 1 : 0,
                }}
                transition={{
                  duration: reducedMotion ? 0 : 0.22,
                }}
              >
                <div className="vv-ai-student-message">
                  <small>
                    {hi ? 'विद्यार्थी' : 'You'}
                  </small>

                  <p>{concept.question[locale]}</p>
                </div>

                <div className="vv-ai-assistant-message">
                  <span className="vv-ai-avatar">
                    <Sparkles
                      size={16}
                      aria-hidden="true"
                    />
                  </span>

                  <div className="vv-ai-response">
                    <strong>
                      {hi
                        ? 'शिक्षा साथी'
                        : 'Learning companion'}
                    </strong>

                    {typing ? (
                      <div
                        className="vv-ai-typing"
                        role="status"
                        aria-label={
                          hi
                            ? 'उदाहरण तैयार हो रहा है'
                            : 'Preparing scripted example'
                        }
                      >
                        <i />
                        <i />
                        <i />
                      </div>
                    ) : (
                      <motion.p
                        initial={{
                          opacity: reducedMotion ? 1 : 0,
                        }}
                        animate={{ opacity: 1 }}
                        transition={{
                          duration:
                            reducedMotion ? 0 : 0.35,
                        }}
                        aria-live="polite"
                      >
                        {concept.explanation[locale]}
                      </motion.p>
                    )}
                  </div>
                </div>

                {!typing && (
                  <motion.div
                    className="vv-ai-key-concept"
                    initial={{
                      opacity: reducedMotion ? 1 : 0,
                    }}
                    animate={{ opacity: 1 }}
                  >
                    <Sparkles
                      size={15}
                      aria-hidden="true"
                    />

                    <div>
                      <strong>
                        {hi
                          ? 'मुख्य अवधारणा'
                          : 'Key concept'}
                      </strong>

                      <p>{concept.takeaway[locale]}</p>
                    </div>
                  </motion.div>
                )}
              </motion.div>
            </AnimatePresence>

            <div className="vv-ai-prompts">
              <p className="vv-ai-small-heading">
                {hi
                  ? 'और जानें'
                  : 'Try another question'}
              </p>

              {concepts
                .filter((item) => item.id !== conceptId)
                .map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      selectConcept(item.id)
                    }
                  >
                    {item.question[locale]}

                    <ChevronRight
                      size={14}
                      aria-hidden="true"
                    />
                  </button>
                ))}
            </div>
          </div>

          <div className="vv-ai-learning-panel">
            <div
              className="vv-ai-mode-switch"
              role="group"
              aria-label={
                hi ? 'शिक्षा मोड' : 'Learning mode'
              }
            >
              {learningModes.map(
                ({ id, Icon, en, hi: hindi }) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={mode === id}
                    onClick={() => setMode(id)}
                  >
                    <Icon
                      size={15}
                      aria-hidden="true"
                    />

                    {hi ? hindi : en}
                  </button>
                ),
              )}
            </div>

            <div className="vv-ai-panel-heading">
              <h3>{concept.title[locale]}</h3>

              <p>
                {hi
                  ? 'देखें, बदलें और समझें।'
                  : 'Explore at your own pace.'}
              </p>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={
                  conceptId +
                  '-' + mode +
                  '-' + revision
                }
                className="vv-ai-panel-content"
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
                {mode === 'visualize' && (
                  <ConceptVisual
                    concept={conceptId}
                    locale={locale}
                  />
                )}

                {mode === 'explain' && (
                  <div className="vv-ai-explanation">
                    <p className="vv-ai-small-heading">
                      {hi
                        ? 'चरणबद्ध व्याख्या'
                        : 'Step-by-step explanation'}
                    </p>

                    <div
                      className="vv-ai-step-progress"
                      aria-label={
                        (step + 1) +
                        ' / ' +
                        concept.steps.length
                      }
                    >
                      {concept.steps.map(
                        (_, index) => (
                          <span
                            key={index}
                            data-active={index <= step}
                          />
                        ),
                      )}
                    </div>

                    <ol className="vv-ai-steps">
                      {concept.steps
                        .slice(0, step + 1)
                        .map((item, index) => (
                          <li key={index}>
                            <span>{index + 1}</span>
                            <p>{item[locale]}</p>
                          </li>
                        ))}
                    </ol>

                    <button
                      type="button"
                      className="vv-ai-primary-button"
                      onClick={() => {
                        if (
                          step + 1 <
                          concept.steps.length
                        ) {
                          setStep((value) => value + 1);
                        } else {
                          setMode('practice');
                        }
                      }}
                    >
                      {step + 1 < concept.steps.length
                        ? hi ? 'अगला चरण' : 'Next step'
                        : hi ? 'अभ्यास करें' : 'Try practice'}

                      <ChevronRight
                        size={16}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
                )}

                {mode === 'practice' && (
                  <div className="vv-ai-practice">
                    <p className="vv-ai-practice-question">
                      {concept.practice.question[locale]}
                    </p>

                    <div className="vv-ai-answer-options">
                      {concept.practice.options.map(
                        (option, index) => (
                          <button
                            key={index}
                            type="button"
                            aria-pressed={answer === index}
                            data-result={
                              answer === index
                                ? correct
                                  ? 'correct'
                                  : 'incorrect'
                                : undefined
                            }
                            onClick={() =>
                              setAnswer(index)
                            }
                          >
                            <span className="vv-ai-answer-letter">
                              {String.fromCharCode(
                                65 + index,
                              )}
                            </span>

                            <span>{option[locale]}</span>

                            {answer === index &&
                              correct && (
                                <CheckCircle2
                                  size={18}
                                  aria-hidden="true"
                                />
                              )}
                          </button>
                        ),
                      )}
                    </div>

                    {answer !== null && (
                      <div
                        role="status"
                        className="vv-ai-answer-feedback"
                        data-correct={correct}
                      >
                        <strong>
                          {correct
                            ? hi
                              ? 'सही उत्तर!'
                              : 'Well done!'
                            : hi
                              ? 'फिर कोशिश करें।'
                              : 'Try again.'}
                        </strong>

                        <p>
                          {correct
                            ? concept.practice.feedback[
                                locale
                              ]
                            : hi
                              ? 'दृश्य या व्याख्या की सहायता लें।'
                              : 'Review the explanation or visual model, then try another answer.'}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        <footer className="vv-ai-workspace-footer">
          <span>
            <CheckCircle2
              size={14}
              aria-hidden="true"
            />

            {hi
              ? 'इंटरैक्टिव शैक्षिक उदाहरण'
              : 'Interactive educational preview'}
          </span>

          <span>
            {hi
              ? 'कोई लाइव एआई अनुरोध नहीं'
              : 'No live AI requests'}
          </span>
        </footer>
      </div>
    </section>
  );
}
