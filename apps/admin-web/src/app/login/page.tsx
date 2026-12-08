import { BookOpen, GraduationCap, ShieldCheck, Workflow } from 'lucide-react';

import { LoginForm } from '@/components/login-form';

const features = [
  {
    icon: BookOpen,
    title: 'Curriculum management',
    description: 'Manage structured academic content.',
  },
  {
    icon: Workflow,
    title: 'Publication workflows',
    description: 'Review and publish learning experiences.',
  },
  {
    icon: ShieldCheck,
    title: 'Secure administration',
    description: 'Permission-based access and auditability.',
  },
];

export default function LoginPage() {
  return (
    <main className="min-h-dvh bg-surface lg:grid lg:grid-cols-[1fr_1fr]">
      <aside className="hidden flex-col bg-slate-950 p-14 text-white lg:flex">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-primary p-3">
            <GraduationCap size={28} />
          </span>

          <div>
            <p className="text-2xl font-bold">VidyaVerse</p>
            <p className="text-xs text-slate-400">Administration workspace</p>
          </div>
        </div>

        <div className="my-auto max-w-xl py-16">
          <p className="mb-5 text-xs font-semibold tracking-widest text-indigo-300 uppercase">
            Academic excellence
          </p>

          <h1 className="text-5xl leading-tight font-semibold tracking-tight">
            Build better learning experiences.
          </h1>

          <p className="mt-5 leading-8 text-slate-400">
            A dedicated workspace for academic teams and platform administrators.
          </p>

          <div className="mt-10 space-y-7">
            {features.map((feature) => (
              <div key={feature.title} className="flex gap-4">
                <span className="h-fit rounded-xl bg-white/10 p-3 text-indigo-300">
                  <feature.icon size={22} />
                </span>

                <div>
                  <p className="font-medium">{feature.title}</p>
                  <p className="mt-1 text-sm text-slate-400">{feature.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="text-sm text-slate-400">Learn. Visualize. Practise. Master.</p>
      </aside>

      <section className="flex min-h-dvh items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <GraduationCap size={36} className="mb-8 text-primary" />

          <p className="text-xs font-semibold tracking-widest text-primary uppercase">
            Administrator portal
          </p>

          <h2 className="mt-3 text-3xl font-bold tracking-tight text-heading">Welcome back</h2>

          <p className="mt-3 mb-8 text-sm leading-6 text-muted">
            Sign in using your authorized VidyaVerse account.
          </p>

          <LoginForm />

          <div className="mt-8 flex items-center gap-3 border-t border-line pt-6">
            <ShieldCheck size={22} className="shrink-0 text-success" />

            <p className="text-xs leading-5 text-muted">
              Access is restricted to authorized academic administration accounts.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
