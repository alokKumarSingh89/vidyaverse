import { CheckCircle2, GraduationCap } from 'lucide-react';

import Link from 'next/link';

import type { ReactNode } from 'react';

const benefits = [
  'Explore interactive concepts',
  'Build confidence through practice',
  'Learn in your preferred language',
];

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-dvh bg-surface lg:grid lg:grid-cols-[0.95fr_1.05fr]">
      <aside className="relative hidden min-h-dvh flex-col overflow-hidden bg-slate-950 p-12 text-white lg:flex xl:p-16">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(79,70,229,0.22),transparent_70%)]"
        />

        <Link href="/" className="relative flex items-center gap-3">
          <span className="rounded-xl bg-primary p-2.5">
            <GraduationCap size={26} />
          </span>

          <span className="text-2xl font-bold tracking-tight">VidyaVerse</span>
        </Link>

        <div className="relative my-auto max-w-xl py-12">
          <svg aria-hidden="true" viewBox="0 0 320 260" className="mx-auto mb-10 w-full max-w-sm">
            <defs>
              <pattern id="auth-grid" width="26" height="26" patternUnits="userSpaceOnUse">
                <path d="M 26 0 L 0 0 0 26" fill="none" stroke="#334155" strokeWidth="0.7" />
              </pattern>
            </defs>

            <rect width="320" height="260" fill="url(#auth-grid)" />

            <circle cx="160" cy="130" r="96" fill="#4f46e5" fillOpacity="0.12" stroke="#818cf8" />

            <ellipse
              cx="160"
              cy="130"
              rx="96"
              ry="38"
              transform="rotate(45 160 130)"
              fill="none"
              stroke="#5eead4"
              strokeWidth="2"
            />

            <ellipse
              cx="160"
              cy="130"
              rx="96"
              ry="38"
              transform="rotate(-45 160 130)"
              fill="none"
              stroke="#a5b4fc"
              strokeWidth="2"
            />

            <circle cx="160" cy="130" r="12" fill="#c7d2fe" />

            <circle cx="92" cy="62" r="6" fill="#5eead4" />

            <circle cx="228" cy="62" r="6" fill="#a5b4fc" />
          </svg>

          <h2 className="text-4xl leading-tight font-semibold tracking-tight xl:text-5xl">
            Understand more.
            <br />
            Achieve more.
          </h2>

          <p className="mt-5 max-w-md leading-relaxed text-slate-300">
            A learning experience that grows with you, from foundational concepts to advanced
            education.
          </p>

          <ul className="mt-8 space-y-4">
            {benefits.map((benefit) => (
              <li key={benefit} className="flex items-center gap-3 text-sm text-slate-200">
                <CheckCircle2 size={18} className="shrink-0 text-teal-300" />

                {benefit}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-sm text-slate-400">Learn. Visualize. Practise. Master.</p>
      </aside>

      <section className="flex min-h-dvh flex-col justify-center px-6 py-10 sm:px-12">
        <div className="mx-auto w-full max-w-md">
          <Link href="/" className="mb-10 flex items-center gap-3 lg:hidden">
            <span className="rounded-xl bg-primary p-2 text-white">
              <GraduationCap size={24} />
            </span>

            <span className="text-xl font-bold text-heading">VidyaVerse</span>
          </Link>

          {children}
        </div>
      </section>
    </main>
  );
}
