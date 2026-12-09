import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface Props {
  readonly page: number;
  readonly limit: number;
  readonly total: number;
  readonly totalPages: number;
  readonly previousHref?: string;
  readonly nextHref?: string;
}

export function AdminTablePagination({
  page,
  limit,
  total,
  totalPages,
  previousHref,
  nextHref,
}: Props) {
  const offset = (page - 1) * limit;
  const start = offset < total ? offset + 1 : 0;
  const end = start === 0 ? 0 : Math.min(offset + limit, total);

  return (
    <nav
      aria-label="Table pagination"
      className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3"
    >
      <p className="text-xs text-muted sm:text-sm">
        Showing {start}–{end} of {total} records
      </p>

      <div className="flex items-center gap-2">
        {previousHref ? (
          <Link href={previousHref} aria-label="Previous page" className="vv-button-secondary">
            <ChevronLeft size={16} aria-hidden="true" />
          </Link>
        ) : (
          <button type="button" disabled aria-label="Previous page" className="vv-button-secondary">
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
        )}

        <span className="px-2 text-xs font-medium text-muted">
          {page} / {Math.max(1, totalPages)}
        </span>

        {nextHref ? (
          <Link href={nextHref} aria-label="Next page" className="vv-button-secondary">
            <ChevronRight size={16} aria-hidden="true" />
          </Link>
        ) : (
          <button type="button" disabled aria-label="Next page" className="vv-button-secondary">
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        )}
      </div>
    </nav>
  );
}
