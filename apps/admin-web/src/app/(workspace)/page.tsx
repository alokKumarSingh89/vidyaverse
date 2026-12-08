import Link from 'next/link';

import { ArrowRight, BookOpen, ShieldCheck, Layers } from 'lucide-react';

import { CurriculumTable } from '@/components/curriculum-table';
import { requireAdminSession } from '@/lib/server/session';
import { listCurricula } from '@/lib/server/curriculum-client';

export default async function DashboardPage() {
  const { token, principal } = await requireAdminSession();

  const curricula = await listCurricula(token, {
    page: 1,
    limit: 5,
  });

  const cards = [
    {
      label: 'Total curricula',
      value: curricula.pagination.total,
      description: 'Academic curriculum records',
      icon: BookOpen,
      style: 'bg-primary-soft text-primary',
    },
    {
      label: 'Curricula displayed',
      value: curricula.items.length,
      description: 'Current overview selection',
      icon: Layers,
      style: 'bg-success-soft text-success',
    },
    {
      label: 'Granted permissions',
      value: principal.permissions.length,
      description: 'Current authorization context',
      icon: ShieldCheck,
      style: 'bg-warning-soft text-warning',
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold tracking-widest text-primary uppercase">
          Administration / Overview
        </p>

        <h1 className="mt-3 text-3xl font-bold tracking-tight text-heading">Academic overview</h1>

        <p className="mt-2 text-sm leading-6 text-muted">
          Manage academic curricula and monitor your workspace.
        </p>
      </div>

      <section
        aria-label="Workspace statistics"
        className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3"
      >
        {cards.map((card) => (
          <article key={card.label} className="admin-panel p-6">
            <span className={`inline-flex rounded-xl p-3 ${card.style}`}>
              <card.icon size={24} />
            </span>

            <p className="mt-5 text-sm font-medium text-muted">{card.label}</p>

            <p className="mt-2 text-3xl font-bold tracking-tight text-heading">{card.value}</p>

            <p className="mt-2 text-xs text-muted">{card.description}</p>
          </article>
        ))}
      </section>

      <section className="admin-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <h2 className="text-lg font-semibold text-heading">Curriculum overview</h2>

            <p className="mt-1 text-sm text-muted">Live academic catalog data</p>
          </div>

          <Link href="/curricula" className="admin-secondary-button">
            View all
            <ArrowRight size={16} />
          </Link>
        </div>

        <CurriculumTable items={curricula.items} />
      </section>
    </div>
  );
}
