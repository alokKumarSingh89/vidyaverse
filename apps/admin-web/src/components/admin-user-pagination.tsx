import Link from 'next/link';

import { ChevronLeft, ChevronRight } from 'lucide-react';

import type { AdminUserPage, AdminUserQuery } from '@/lib/auth/admin-user.types';

interface Props {
  readonly query: AdminUserQuery;
  readonly page: AdminUserPage;
}

function pageHref(query: AdminUserQuery, offset: number): string {
  const params = new URLSearchParams();

  if (query.search) params.set('search', query.search);
  if (query.status) params.set('status', query.status);
  if (query.role) params.set('role', query.role);

  if (offset > 0) {
    params.set('offset', String(offset));
  }

  const search = params.toString();

  return search ? '/users?' + search : '/users';
}

export function AdminUserPagination({ query, page }: Props) {
  const { limit, offset, total, hasMore } = page.pagination;

  const currentPage = Math.floor(offset / limit) + 1;
  const totalPages = Math.max(1, Math.ceil(total / limit));

  const first = page.items.length > 0 ? offset + 1 : 0;

  const last = page.items.length > 0 ? Math.min(offset + page.items.length, total) : 0;

  const previousOffset = Math.max(0, offset - limit);
  const nextOffset = offset + limit;

  const canPrevious = offset > 0;
  const canNext = hasMore && nextOffset <= 10000;

  return (
    <footer className="flex min-w-0 flex-col gap-3 border-t border-line px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-xs text-muted">
          Showing {first.toLocaleString('en-IN')}
          {' - '}
          {last.toLocaleString('en-IN')}
          {' of '}
          {total.toLocaleString('en-IN')} users
        </p>

        {hasMore && !canNext && (
          <p className="mt-1 text-xs text-muted">
            Refine your filters to find additional accounts.
          </p>
        )}
      </div>

      <nav
        aria-label="User pagination"
        className="flex flex-wrap items-center justify-between gap-2 sm:justify-end"
      >
        {canPrevious ? (
          <Link href={pageHref(query, previousOffset)} className="vv-button-secondary">
            <ChevronLeft size={16} aria-hidden="true" />
            Previous
          </Link>
        ) : (
          <button type="button" disabled className="vv-button-secondary">
            <ChevronLeft size={16} aria-hidden="true" />
            Previous
          </button>
        )}

        <span className="px-1 text-xs font-medium tabular-nums text-muted">
          Page {currentPage} of {totalPages}
        </span>

        {canNext ? (
          <Link href={pageHref(query, nextOffset)} className="vv-button-secondary">
            Next
            <ChevronRight size={16} aria-hidden="true" />
          </Link>
        ) : (
          <button type="button" disabled className="vv-button-secondary">
            Next
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        )}
      </nav>
    </footer>
  );
}
