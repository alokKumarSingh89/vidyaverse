import Link from 'next/link';

import type { ReactNode } from 'react';

import { ArrowLeft, ChevronLeft, ChevronRight, BookOpen } from 'lucide-react';

import type { CurriculumPage } from '@/lib/auth/curriculum.types';

import { AdminPageHeader } from './admin-page-header';
import type { AdminBreadcrumb } from './admin-breadcrumbs';

export function ExplorerPanel({
  title,
  description,
  back,
  backLabel = 'Back to curriculum',
  breadcrumbs,
  actions,
  children,
}: {
  readonly title: string;
  readonly description?: string;
  readonly back: string;
  readonly backLabel?: string;
  readonly breadcrumbs?: readonly AdminBreadcrumb[];
  readonly actions?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <div className="vv-page min-w-0">
      <AdminPageHeader
        title={title}
        description={description}
        breadcrumbs={breadcrumbs}
        actions={
          <>
            <Link href={back} className="vv-button-secondary">
              <ArrowLeft size={16} aria-hidden="true" />
              {backLabel}
            </Link>
            {actions}
          </>
        }
      />

      <div className="min-w-0 space-y-5">{children}</div>
    </div>
  );
}

export function ExplorerPagination({
  pagination,
  href,
  unitId,
}: {
  readonly pagination: CurriculumPage['pagination'];
  readonly href: string;
  readonly unitId?: string;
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
      className="vv-panel flex flex-wrap items-center justify-between gap-3 p-4"
    >
      <p className="text-sm text-muted">
        Page {pagination.page} of {Math.max(1, pagination.totalPages)}
        {' · '}
        {pagination.total} records
      </p>

      <div className="flex flex-wrap items-center gap-2">
        {pagination.hasPrevious && pagination.page > 1 && (
          <Link href={pageLink(pagination.page - 1)} className="vv-button-secondary">
            <ChevronLeft size={16} aria-hidden="true" />
            Previous
          </Link>
        )}

        {pagination.hasNext && pagination.page < 1000 && (
          <Link href={pageLink(pagination.page + 1)} className="vv-button-secondary">
            Next
            <ChevronRight size={16} aria-hidden="true" />
          </Link>
        )}
      </div>
    </nav>
  );
}

export function ExplorerRows({
  children,
  empty,
  emptyTitle = 'No records found.',
  emptyDescription = 'There are no records matching this request.',
}: {
  readonly children: ReactNode;
  readonly empty: boolean;
  readonly emptyTitle?: string;
  readonly emptyDescription?: string;
}) {
  if (empty) {
    return (
      <div className="vv-panel px-4 py-10 text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-primary-soft text-primary">
          <BookOpen size={22} aria-hidden="true" />
        </span>

        <h2 className="mt-4 text-base font-semibold text-heading">{emptyTitle}</h2>

        <p className="mx-auto mt-2 max-w-md text-sm text-muted">{emptyDescription}</p>
      </div>
    );
  }

  return <ul className="vv-panel min-w-0 divide-y divide-line">{children}</ul>;
}

export function ExplorerStat({
  label,
  value,
}: {
  readonly label: string;
  readonly value: ReactNode;
}) {
  return (
    <div className="vv-panel min-w-0 p-4">
      <p className="text-sm text-muted">{label}</p>

      <div className="mt-2 wrap-anywhere text-xl font-semibold text-heading">{value}</div>
    </div>
  );
}
