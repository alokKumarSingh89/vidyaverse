import {
  ArrowRight,
  BookOpen,
  BrainCircuit,
  ChartNoAxesCombined,
  GraduationCap,
  Shapes,
  UsersRound,
} from 'lucide-react';

import { PublicHeader } from '@/components/layout/public-header';
import { PublicFooter } from '@/components/layout/public-footer';
import { GeometryPreview } from '@/components/marketing/geometry-preview';

const features = [
  {
    icon: Shapes,
    title: 'Visual learning',
    description:
      'Understand concepts through interactive diagrams, experiments and visual explanations.',
  },
  {
    icon: BrainCircuit,
    title: 'Intelligent practice',
    description:
      'Our planned AI-powered practice will help learners strengthen their understanding.',
  },
  {
    icon: ChartNoAxesCombined,
    title: 'Meaningful progress',
    description:
      'Build mastery through structured lessons and future personalized learning analytics.',
  },
];

const educationLevels = [
  {
    icon: BookOpen,
    title: 'Primary education',
    description: 'Class 1–5',
    status: 'Planned expansion',
  },
  {
    icon: Shapes,
    title: 'Middle school',
    description: 'Class 6–8',
    status: 'Initial mathematics pilot',
  },
  {
    icon: BrainCircuit,
    title: 'Secondary education',
    description: 'Class 9–12',
    status: 'Planned expansion',
  },
  {
    icon: GraduationCap,
    title: 'Higher education',
    description: 'Undergraduate and postgraduate',
    status: 'Planned expansion',
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <PublicHeader />

      <main>
        {/* Hero section */}
        <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 lg:grid-cols-2 lg:gap-16 lg:px-10 lg:py-24">
          <div>
            <p className="mb-5 text-xs font-semibold tracking-[0.18em] text-primary uppercase">
              Learn beyond the textbook
            </p>

            <h1 className="text-4xl leading-[1.12] font-bold tracking-tight text-heading sm:text-5xl lg:text-6xl">
              Don&apos;t just study.
              <span className="mt-2 block text-primary">Experience learning.</span>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-8 text-muted sm:text-lg">
              Understand concepts through interactive experiments, visual explanations and
              meaningful practice.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="#interactive-demo"
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-4 text-sm font-semibold text-white transition-colors hover:bg-primary-hover"
              >
                Explore interactive demo
                <ArrowRight size={17} />
              </a>

              <a
                href="#how-it-works"
                className="inline-flex items-center rounded-xl border border-line-strong bg-surface px-6 py-4 text-sm font-semibold text-heading transition-colors hover:bg-surface-muted"
              >
                How it works
              </a>
            </div>

            <p className="mt-5 max-w-lg text-sm leading-6 text-muted">
              Starting with Class 6–8 mathematics. Our vision extends from Class 1 to postgraduate
              education.
            </p>
          </div>

          <GeometryPreview />
        </section>

        {/* Learning approach */}
        <section id="how-it-works" className="scroll-mt-24 border-y border-line bg-surface">
          <div className="mx-auto max-w-7xl px-5 py-16 lg:px-10">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold tracking-widest text-primary uppercase">
                The VidyaVerse approach
              </p>

              <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading">
                A better way to understand
              </h2>

              <p className="mt-4 leading-7 text-muted">
                Move beyond memorization. Develop real understanding through visualization,
                experimentation and practice.
              </p>
            </div>

            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {features.map((feature) => (
                <article
                  key={feature.title}
                  className="rounded-2xl border border-line bg-surface p-6 shadow-card"
                >
                  <span className="inline-flex rounded-xl bg-primary-soft p-3 text-primary">
                    <feature.icon size={25} strokeWidth={1.8} />
                  </span>

                  <h3 className="mt-5 text-lg font-semibold text-heading">{feature.title}</h3>

                  <p className="mt-3 text-sm leading-7 text-muted">{feature.description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Education levels */}
        <section id="explore" className="mx-auto max-w-7xl scroll-mt-24 px-5 py-16 lg:px-10">
          <p className="text-xs font-semibold tracking-widest text-primary uppercase">
            Education without boundaries
          </p>

          <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading">
            Every stage of learning
          </h2>

          <p className="mt-4 max-w-2xl leading-7 text-muted">
            A platform designed to grow with learners, from foundational concepts to advanced
            university education.
          </p>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {educationLevels.map((level) => (
              <article
                key={level.title}
                className="rounded-2xl border border-line bg-surface p-6 shadow-card"
              >
                <span className="inline-flex rounded-xl bg-primary-soft p-3 text-primary">
                  <level.icon size={26} strokeWidth={1.8} />
                </span>

                <h3 className="mt-5 text-lg font-semibold text-heading">{level.title}</h3>

                <p className="mt-2 text-sm leading-6 text-muted">{level.description}</p>

                <p className="mt-5 text-xs font-semibold text-primary">{level.status}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Parent experience */}
        <section id="parents" className="mx-auto max-w-7xl scroll-mt-24 px-5 pb-16 lg:px-10">
          <div className="rounded-3xl bg-heading p-8 text-white sm:p-12">
            <UsersRound size={32} className="text-indigo-300" />

            <h2 className="mt-5 max-w-xl text-3xl font-bold tracking-tight">
              Learning is a journey we share.
            </h2>

            <p className="mt-4 max-w-2xl leading-8 text-slate-300">
              Our planned parent workspace will help families understand learning progress, identify
              areas for improvement and support children in their preferred language.
            </p>

            <p lang="hi" className="mt-6 font-hindi text-lg leading-8 text-indigo-200">
              समझकर सीखें, आत्मविश्वास के साथ आगे बढ़ें।
            </p>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
