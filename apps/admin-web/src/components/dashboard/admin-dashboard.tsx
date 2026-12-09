import Link from 'next/link';

import { ArrowRight, BookOpen, ShieldCheck } from 'lucide-react';

import { CurriculumTable } from '@/components/curriculum-table';

import type { hasPermission } from '@/lib/auth/permissions';
import type { listCurricula } from '@/lib/server/curriculum-client';

import { DashboardStat } from './dashboard-stat';
import { DashboardQuickAccess } from './dashboard-quick-access';

type CurriculumPage = Awaited<ReturnType<typeof listCurricula>>;

interface AdminDashboardProps {
  readonly curricula: CurriculumPage;
  readonly permissions: Parameters<typeof hasPermission>[0];
}

export function AdminDashboard({ curricula, permissions }: AdminDashboardProps) {
  return (
    <div className="min-w-0 space-y-6 sm:space-y-7">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-heading sm:text-2xl">
            Overview
          </h1>

          <p className="mt-2 text-sm leading-relaxed text-muted">
            Manage your academic platform and user access.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-md bg-success-soft px-2.5 py-1.5 text-xs font-medium text-success">
          <ShieldCheck size={15} aria-hidden="true" />
          Authorized session
        </span>
      </header>

      <section
        aria-label="Workspace statistics"
        className="grid min-w-0 gap-3 sm:grid-cols-2 sm:gap-4"
      >
        <DashboardStat
          label="Total curricula"
          value={curricula.pagination.total}
          description="Academic catalog records"
          icon={BookOpen}
        />

        <DashboardStat
          label="Granted permissions"
          value={permissions.length}
          description="Your current access privileges"
          icon={ShieldCheck}
          tone="success"
        />
      </section>

      <DashboardQuickAccess permissions={permissions} />

      <section
        aria-labelledby="dashboard-curriculum-overview"
        className="admin-panel min-w-0 overflow-hidden"
      >
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4 sm:p-5">
          <div className="min-w-0">
            <h2
              id="dashboard-curriculum-overview"
              className="text-base font-semibold text-heading sm:text-lg"
            >
              Curriculum overview
            </h2>

            <p className="mt-1 text-xs leading-relaxed text-muted sm:text-sm">
              Academic catalog preview
            </p>
          </div>

          <Link href="/curricula" className="vv-button-secondary shrink-0">
            View all
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </header>

        {curricula.items.length === 0 ? (
          <div className="flex flex-col items-center px-4 py-10 text-center">
            <span className="mb-3 flex size-10 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <BookOpen size={20} aria-hidden="true" />
            </span>

            <h3 className="text-sm font-semibold text-heading">No curricula available</h3>

            <p className="mt-2 max-w-xs text-sm leading-relaxed text-muted">
              Academic catalog records will appear here when available.
            </p>
          </div>
        ) : (
          <div className="min-w-0">
            <div className="hidden sm:block">
              <CurriculumTable items={curricula.items} />
            </div>

            <ul aria-label="Curriculum preview" className="divide-y divide-line sm:hidden">
              {curricula.items.map((curriculum) => (
                <li key={curriculum.id}>
                  <Link
                    href={'/curricula/' + curriculum.id + '/versions'}
                    className="flex min-w-0 items-center gap-3 p-4 hover:bg-canvas"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                      <BookOpen size={17} aria-hidden="true" />
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold break-words text-heading">
                        {curriculum.name}
                      </span>

                      <span className="mt-1 block text-xs break-words text-muted">
                        {curriculum.code}
                      </span>
                    </span>

                    <ArrowRight size={16} aria-hidden="true" className="shrink-0 text-primary" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}

        <footer className="border-t border-line px-4 py-3 sm:px-5">
          <p className="text-xs text-muted">
            Showing {curricula.items.length} of {curricula.pagination.total.toLocaleString('en-IN')}{' '}
            curricula
          </p>
        </footer>
      </section>
    </div>
  );
}
