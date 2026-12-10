'use client';

import {
  useId,
  useState,
} from 'react';

import {
  GraduationCap,
  RotateCcw,
  Users,
} from 'lucide-react';

import { motion } from 'motion/react';
import { useSafeReducedMotion } from '@/hooks/use-safe-reduced-motion';

import type {
  Locale,
} from '@/lib/i18n/public-messages';

import type {
  DashboardRole,
  SubjectId,
} from '@/lib/public/learning-dashboard/demo-data';

import {
  StudentDashboard,
} from './learning-dashboard/student-dashboard';

import {
  ParentDashboard,
} from './learning-dashboard/parent-dashboard';

export function CapabilityPreview({
  locale,
}: Readonly<{
  locale: Locale;
}>) {
  const hi = locale === 'hi';

  const id = useId();

  const reducedMotion = useSafeReducedMotion();

  const [role, setRole] =
    useState<DashboardRole>('student');

  const [completed, setCompleted] =
    useState<SubjectId[]>([]);

  const [revision, setRevision] =
    useState(0);

  function completeActivity(
    subject: SubjectId,
  ) {
    setCompleted((current) => {
      if (current.includes(subject)) {
        return current;
      }

      return [...current, subject];
    });
  }

  function resetDemo() {
    setCompleted([]);
    setRole('student');

    setRevision(
      (current) => current + 1,
    );
  }

  const roles = [
    {
      id: 'student' as const,
      icon: GraduationCap,
      title: hi
        ? 'विद्यार्थी अनुभव'
        : 'Student experience',
    },
    {
      id: 'parent' as const,
      icon: Users,
      title: hi
        ? 'अभिभावक अनुभव'
        : 'Parent experience',
    },
  ];

  return (
    <section
      id="parents"
      className="vv-marketing-container vv-marketing-section vv-learning-dashboard-section"
      aria-labelledby={id + '-heading'}
    >
      <div className="vv-learning-dashboard-heading">
        <p className="vv-learning-dashboard-eyebrow">
          {hi
            ? 'मिलकर सीखें और आगे बढ़ें'
            : 'LEARN AND GROW TOGETHER'}
        </p>

        <h2 id={id + '-heading'}>
          {hi
            ? 'हर विद्यार्थी और अभिभावक के लिए।'
            : 'Built for learners. Designed for families.'}
        </h2>

        <p>
          {hi
            ? 'विद्यार्थी अपनी गति से सीख सकते हैं और अभिभावक उनकी प्रगति को समझ सकते हैं। नीचे इंटरैक्टिव नमूना अनुभव देखें।'
            : 'Students explore at their own pace, while parents gain a clearer understanding of their learning journey. Try both interactive experiences below.'}
        </p>
      </div>

      <div className="vv-learning-dashboard-shell">
        <header className="vv-learning-dashboard-topbar">
          <div className="vv-learning-dashboard-brand">
            <span className="vv-learning-dashboard-brand-icon">
              <GraduationCap
                size={24}
                aria-hidden="true"
              />
            </span>

            <div>
              <strong>VidyaVerse</strong>

              <small>
                {hi
                  ? 'शिक्षण डैशबोर्ड'
                  : 'Learning dashboard'}
              </small>
            </div>
          </div>

          <div className="vv-learning-dashboard-top-actions">
            <span className="vv-learning-dashboard-demo-label">
              {hi
                ? 'नमूना डेटा'
                : 'Demo data'}
            </span>

            <button
              type="button"
              onClick={resetDemo}
              aria-label={
                hi
                  ? 'डेमो रीसेट करें'
                  : 'Reset dashboard demo'
              }
            >
              <RotateCcw
                size={16}
                aria-hidden="true"
              />

              <span>
                {hi ? 'रीसेट' : 'Reset'}
              </span>
            </button>
          </div>
        </header>

        <div
          className="vv-learning-dashboard-switcher"
          role="group"
          aria-label={
            hi
              ? 'डैशबोर्ड अनुभव चुनें'
              : 'Choose dashboard experience'
          }
        >
          {roles.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={
                  role === item.id
                }
                onClick={() =>
                  setRole(item.id)
                }
              >
                <Icon
                  size={19}
                  aria-hidden="true"
                />

                {item.title}
              </button>
            );
          })}
        </div>

        <motion.div
          key={role + '-' + revision}
          className="vv-learning-dashboard-view"
          initial={{
            opacity: reducedMotion ? 1 : 0.7,
            y: reducedMotion ? 0 : 6,
          }}
          animate={{
            opacity: 1,
            y: 0,
          }}
          transition={{
            duration: reducedMotion ? 0 : 0.25,
          }}
        >
          {role === 'student' ? (
            <StudentDashboard
              locale={locale}
              completed={completed}
              onComplete={completeActivity}
            />
          ) : (
            <ParentDashboard
              locale={locale}
              completed={completed}
            />
          )}
        </motion.div>

        <footer className="vv-learning-dashboard-footer">
          {hi
            ? 'यह काल्पनिक डेटा पर आधारित इंटरैक्टिव डेमो है। कोई वास्तविक विद्यार्थी रिकॉर्ड उपयोग नहीं किया गया है।'
            : 'Interactive product demonstration using fictional data. No real student records are accessed or stored.'}
        </footer>
      </div>
    </section>
  );
}
