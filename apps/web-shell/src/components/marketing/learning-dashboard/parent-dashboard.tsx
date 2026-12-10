'use client';

import { useState } from 'react';

import Link from 'next/link';

import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  GraduationCap,
  Languages,
  Lightbulb,
  Target,
} from 'lucide-react';

import { motion } from 'motion/react';
import { useSafeReducedMotion } from '@/hooks/use-safe-reduced-motion';

import {
  demoProfile,
  demoSubjects,
  getSubjectProgress,
} from '@/lib/public/learning-dashboard/demo-data';

import type {
  DashboardLocale,
  SubjectId,
} from '@/lib/public/learning-dashboard/demo-data';

import {
  DashboardMetrics,
} from './dashboard-metrics';

import {
  LearningActivityChart,
} from './learning-activity-chart';

import {
  SubjectProgress,
} from './subject-progress';

export function ParentDashboard({
  locale,
  completed,
}: Readonly<{
  locale: DashboardLocale;
  completed: readonly SubjectId[];
}>) {
  const hi = locale === 'hi';

  const reducedMotion = useSafeReducedMotion();

  const [explanationLanguage, setExplanationLanguage] =
    useState<DashboardLocale>(locale);

  const lowestProgressSubject =
    [...demoSubjects].sort(
      (first, second) =>
        getSubjectProgress(first, completed) -
        getSubjectProgress(second, completed),
    )[0];

  return (
    <div className="vv-dashboard-content">
      <div className="vv-dashboard-welcome vv-dashboard-welcome-parent">
        <div>
          <small>
            {hi
              ? 'अभिभावक अवलोकन'
              : 'PARENT LEARNING OVERVIEW'}
          </small>

          <h3>
            {hi
              ? 'आरव की सीखने की यात्रा'
              : 'Aarav’s learning journey'}
          </h3>

          <p>
            {hi
              ? 'अपने बच्चे की प्रगति समझें और सीखने में सहयोग करें।'
              : 'Understand your child’s progress and support their learning with confidence.'}
          </p>

          <span className="vv-dashboard-profile-label">
            <GraduationCap
              size={16}
              aria-hidden="true"
            />

            {hi ? 'कक्षा 7' : 'Class 7'}
            {' · CBSE'}
          </span>
        </div>

        <div
          className="vv-dashboard-profile-avatar"
          aria-hidden="true"
        >
          <span>
            {hi ? 'आ' : 'A'}
          </span>
        </div>
      </div>

      <DashboardMetrics
        metrics={[
          {
            label: hi
              ? 'सक्रिय अध्ययन दिवस'
              : 'Active learning days',
            value: hi ? '5 दिन' : '5 days',
            icon: CalendarDays,
            color: '#4338ca',
            background: '#eef2ff',
          },
          {
            label: hi
              ? 'अभ्यास स्कोर'
              : 'Practice score',
            value:
              demoProfile.practiceScore + '%',
            icon: Target,
            color: '#0f766e',
            background: '#f0fdfa',
          },
          {
            label: hi
              ? 'पूर्ण गतिविधियाँ'
              : 'Completed activities',
            value: String(
              demoProfile.completedLessons +
              completed.length,
            ),
            icon: BookOpen,
            color: '#b45309',
            background: '#fffbeb',
          },
        ]}
      />

      <div className="vv-dashboard-parent-grid">
        <LearningActivityChart
          locale={locale}
        />

        <SubjectProgress
          locale={locale}
          completed={completed}
        />
      </div>

      <article className="vv-dashboard-panel">
        <div className="vv-dashboard-panel-heading">
          <div>
            <h4>
              {hi
                ? 'हाल के मूल्यांकन'
                : 'Recent assessments'}
            </h4>

            <p>
              {hi
                ? 'नमूना मूल्यांकन परिणाम'
                : 'Illustrative assessment results'}
            </p>
          </div>
        </div>

        <div className="vv-dashboard-table-scroll">
          <table className="vv-dashboard-table">
            <thead>
              <tr>
                <th scope="col">
                  {hi ? 'विषय' : 'Subject'}
                </th>

                <th scope="col">
                  {hi
                    ? 'मूल्यांकन'
                    : 'Assessment'}
                </th>

                <th scope="col">
                  {hi ? 'स्कोर' : 'Score'}
                </th>

                <th scope="col">
                  {hi ? 'स्थिति' : 'Status'}
                </th>
              </tr>
            </thead>

            <tbody>
              {demoSubjects.map((subject) => (
                <tr key={subject.id}>
                  <td>
                    {subject.name[locale]}
                  </td>

                  <td>
                    {hi
                      ? 'अध्याय अभ्यास'
                      : 'Chapter practice'}
                  </td>

                  <td>
                    <strong>
                      {subject.score}%
                    </strong>
                  </td>

                  <td>
                    <span className="vv-dashboard-completed">
                      <CheckCircle2
                        size={14}
                        aria-hidden="true"
                      />

                      {hi
                        ? 'पूर्ण'
                        : 'Completed'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>

      <div className="vv-dashboard-parent-grid">
        <article className="vv-dashboard-recommendation">
          <span className="vv-dashboard-recommendation-icon">
            <Lightbulb
              size={22}
              aria-hidden="true"
            />
          </span>

          <h4>
            {hi
              ? 'सीखने का सुझाव'
              : 'Learning recommendation'}
          </h4>

          <p>
            {hi
              ? 'नमूना प्रगति के आधार पर इस विषय के नियमित अभ्यास पर ध्यान दें:'
              : 'Based on the sample progress, consider additional practice in:'}
          </p>

          <strong>
            {lowestProgressSubject.name[locale]}
          </strong>

          <p>
            {hi
              ? 'छोटी और नियमित गतिविधियों से समझ को मजबूत करें।'
              : 'Use short, regular learning activities to reinforce understanding.'}
          </p>

          <small>
            {hi
              ? 'नियम आधारित नमूना सुझाव'
              : 'Rule-based sample recommendation'}
          </small>
        </article>

        <article className="vv-dashboard-panel">
          <div className="vv-dashboard-panel-heading">
            <div>
              <h4>
                <Languages
                  size={18}
                  aria-hidden="true"
                />

                {hi
                  ? 'अपनी भाषा में समझें'
                  : 'Understand in your language'}
              </h4>

              <p>
                {hi
                  ? 'अभिभावकों के लिए भाषा सहायता'
                  : 'Multilingual parent assistance'}
              </p>
            </div>
          </div>

          <div
            className="vv-dashboard-language-buttons"
            role="group"
            aria-label={
              hi
                ? 'व्याख्या की भाषा'
                : 'Explanation language'
            }
          >
            {(['en', 'hi'] as const).map(
              (language) => (
                <button
                  key={language}
                  type="button"
                  aria-pressed={
                    explanationLanguage === language
                  }
                  onClick={() =>
                    setExplanationLanguage(language)
                  }
                >
                  {language === 'en'
                    ? 'English'
                    : 'हिंदी'}
                </button>
              ),
            )}
          </div>

          <motion.div
            key={explanationLanguage}
            className="vv-dashboard-explanation"
            lang={explanationLanguage}
            initial={{
              opacity: reducedMotion ? 1 : 0,
              y: reducedMotion ? 0 : 4,
            }}
            animate={{
              opacity: 1,
              y: 0,
            }}
            transition={{
              duration: reducedMotion ? 0 : 0.25,
            }}
            aria-live="polite"
          >
            <strong>
              {explanationLanguage === 'hi'
                ? 'त्रिभुज क्या है?'
                : 'What is a triangle?'}
            </strong>

            <p>
              {explanationLanguage === 'hi'
                ? 'त्रिभुज तीन भुजाओं और तीन कोणों वाली एक बंद आकृति है। समतल त्रिभुज के तीनों आंतरिक कोणों का योग 180° होता है।'
                : 'A triangle is a closed shape with three sides and three angles. The interior angles of a triangle in a plane add up to 180°.'}
            </p>
          </motion.div>

          <small className="vv-dashboard-demo-note">
            {hi
              ? 'पूर्वनिर्धारित व्याख्या · लाइव AI नहीं'
              : 'Prepared explanation · Not live AI'}
          </small>
        </article>
      </div>

      <Link
        href="/register"
        className="vv-dashboard-text-link"
      >
        {hi
          ? 'अपने बच्चे की शिक्षा में सहयोग करें'
          : 'Support your child’s learning journey'}

        <ArrowRight
          size={16}
          aria-hidden="true"
        />
      </Link>
    </div>
  );
}
