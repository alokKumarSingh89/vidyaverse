import Link from 'next/link';

import { ChevronLeft, ChevronRight } from 'lucide-react';

interface Props {
  readonly page: number;
  readonly totalPages: number;
  readonly total: number;
  readonly itemCount: number;
  readonly limit: number;
  readonly search: string;
  readonly hasPrevious: boolean;
  readonly hasNext: boolean;
}

export function curriculumPageHref(page: number, search: string): string {
  const query = new URLSearchParams({
    page: String(page),
  });

  if (search) {
    query.set('search', search);
  }

  return `/curricula?${query.toString()}`;
}

export function CurriculumPagination({
  page,
  totalPages,
  total,
  itemCount,
  limit,
  search,
  hasPrevious,
  hasNext,
}: Props) {
  const first = itemCount > 0 ? (page - 1) * limit + 1 : 0;

  const last = itemCount > 0 ? Math.min(first + itemCount - 1, total) : 0;

  const canGoPrevious = hasPrevious && page > 1;
  const canGoNext = hasNext && page < 1000;

  return (
    <nav
      aria-label="Curriculum pagination"
      className="flex flex-col gap-3 border-t border-line p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0">
        <p className="text-sm font-medium text-heading">
          Showing {first}–{last} of {total}
        </p>

        <p className="mt-1 text-xs text-muted">
          Page {page} of {Math.max(1, totalPages)}
        </p>
      </div>

      <div className="flex items-center gap-2">
        {canGoPrevious ? (
          <Link
            href={curriculumPageHref(page - 1, search)}
            className="vv-button-secondary flex-1 sm:flex-none"
          >
            <ChevronLeft size={16} aria-hidden="true" />
            Previous
          </Link>
        ) : (
          <button type="button" disabled className="vv-button-secondary flex-1 sm:flex-none">
            <ChevronLeft size={16} aria-hidden="true" />
            Previous
          </button>
        )}

        <span
          aria-current="page"
          aria-label={`Current page ${page}`}
          className="grid min-h-10 min-w-10 shrink-0 place-items-center rounded-lg bg-primary-soft px-2 text-sm font-semibold text-primary"
        >
          {page}
        </span>

        {canGoNext ? (
          <Link
            href={curriculumPageHref(page + 1, search)}
            className="vv-button-secondary flex-1 sm:flex-none"
          >
            Next
            <ChevronRight size={16} aria-hidden="true" />
          </Link>
        ) : (
          <button type="button" disabled className="vv-button-secondary flex-1 sm:flex-none">
            Next
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        )}
      </div>
    </nav>
  );
}
