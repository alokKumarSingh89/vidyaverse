import Link from 'next/link';

import type { ReactNode } from 'react';

import { ArrowLeft, ChevronLeft, ChevronRight, BookOpen } from 'lucide-react';

import type { CurriculumPage } from '@/lib/auth/curriculum.types';

export function ExplorerPanel({
  title,
  description,
  back,
  children,
}: {
  title: string;
  description?: string;
  back: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-6">
      <Link
        href={back}
        className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
      >
        <ArrowLeft size={16} />
        Back to curriculum
      </Link>

      <header>
        <h1 className="text-3xl font-bold text-heading">{title}</h1>

        {description && <p className="mt-2 text-sm text-muted">{description}</p>}
      </header>

      <section className="space-y-5 rounded-2xl border border-line bg-surface p-6">
        {children}
      </section>
    </div>
  );
}

export function ExplorerPagination({
  pagination,
  href,
  unitId,
}: {
  pagination: CurriculumPage['pagination'];
  href: string;
  unitId?: string;
}) {
  function pageLink(page: number) {
    const query = new URLSearchParams({
      page: String(page),
    });

    if (unitId) {
      query.set('unitId', unitId);
    }

    return `${href}?${query.toString()}`;
  }

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5"
    >
      <p className="text-sm text-muted">
        Page {pagination.page} of {Math.max(1, pagination.totalPages)}
        {' · '}
        {pagination.total} records
      </p>

      <div className="flex items-center gap-3">
        {pagination.hasPrevious && pagination.page > 1 && (
          <Link
            href={pageLink(pagination.page - 1)}
            className="inline-flex items-center gap-2 rounded-lg border border-line px-4 py-2 text-sm font-medium text-heading"
          >
            <ChevronLeft size={16} />
            Previous
          </Link>
        )}

        {pagination.hasNext && pagination.page < 1000 && (
          <Link
            href={pageLink(pagination.page + 1)}
            className="inline-flex items-center gap-2 rounded-lg border border-line px-4 py-2 text-sm font-medium text-heading"
          >
            Next
            <ChevronRight size={16} />
          </Link>
        )}
      </div>
    </nav>
  );
}

export function ExplorerRows({ children, empty }: { children: ReactNode; empty: boolean }) {
  if (empty) {
    return (
      <div className="py-12 text-center">
        <BookOpen size={36} className="mx-auto text-muted" />

        <h2 className="mt-4 font-semibold text-heading">No records found.</h2>

        <p className="mt-2 text-sm text-muted">There are no records matching this request.</p>
      </div>
    );
  }

  return <ul className="divide-y divide-line">{children}</ul>;
}

export function ExplorerStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-line bg-canvas p-4">
      <p className="text-sm text-muted">{label}</p>

      <p className="mt-2 text-2xl font-semibold text-heading">{value}</p>
    </div>
  );
}
