'use client';

import {
  BookOpen,
  Calculator,
  Languages,
} from 'lucide-react';

import {
  demoSubjects,
  getSubjectProgress,
} from '@/lib/public/learning-dashboard/demo-data';

import type {
  DashboardLocale,
  SubjectId,
} from '@/lib/public/learning-dashboard/demo-data';

import {
  DashboardProgress,
} from './dashboard-metrics';

const icons = {
  mathematics: Calculator,
  english: BookOpen,
  hindi: Languages,
};

export function SubjectProgress({
  locale,
  completed,
}: Readonly<{
  locale: DashboardLocale;
  completed: readonly SubjectId[];
}>) {
  const hi = locale === 'hi';

  return (
    <article className="vv-dashboard-panel">
      <div className="vv-dashboard-panel-heading">
        <div>
          <h4>
            {hi
              ? 'विषयवार प्रगति'
              : 'Subject progress'}
          </h4>

          <p>
            {hi
              ? 'अध्ययन और मूल्यांकन'
              : 'Learning and assessment overview'}
          </p>
        </div>
      </div>

      <div className="vv-dashboard-subject-list">
        {demoSubjects.map((subject) => {
          const Icon = icons[subject.id];

          return (
            <div
              key={subject.id}
              className="vv-dashboard-subject-row"
            >
              <span
                className="vv-dashboard-subject-icon"
                style={{
                  color: subject.color,
                  background: subject.background,
                }}
              >
                <Icon
                  size={20}
                  aria-hidden="true"
                />
              </span>

              <div className="vv-dashboard-subject-detail">
                <div className="vv-dashboard-subject-title">
                  <strong>
                    {subject.name[locale]}
                  </strong>

                  <small>
                    {hi
                      ? 'मूल्यांकन'
                      : 'Assessment'}
                    {' '}
                    {subject.score}%
                  </small>
                </div>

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
              </div>
            </div>
          );
        })}
      </div>
    </article>
  );
}
