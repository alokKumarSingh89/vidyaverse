import {
  ADMIN_PERMISSION,
  hasPermission,
} from '@/lib/auth/permissions';

import Link from 'next/link';

import { ChevronLeft, ChevronRight, Search } from 'lucide-react';

import { CurriculumTable } from '@/components/curriculum-table';
import { requireAdminSession } from '@/lib/server/session';
import { listCurricula } from '@/lib/server/curriculum-client';

type SearchParameters = {
  page?: string | string[];
  search?: string | string[];
};

export default async function CurriculaPage({
  searchParams,
}: {
  searchParams: Promise<SearchParameters>;
}) {
  const { token } = await requireAdminSession();
  const params = await searchParams;

  const requestedPage = typeof params.page === 'string' ? Number(params.page) : 1;

  const page =
    Number.isSafeInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 1000
      ? requestedPage
      : 1;

  const search = typeof params.search === 'string' ? params.search.trim().slice(0, 100) : '';

  const result = await listCurricula(token, {
    page,
    limit: 20,
    search,
  });

  function pageHref(targetPage: number): string {
    const query = new URLSearchParams({
      page: String(targetPage),
    });

    if (search) query.set('search', search);

    return `/curricula?${query.toString()}`;
  }

  return (
    <div className="space-y-7">
      <div>
        <p className="text-xs font-semibold tracking-widest text-primary uppercase">
          Administration / Curriculum
        </p>

        <h1 className="mt-3 text-3xl font-bold tracking-tight text-heading">
          Curriculum management
        </h1>

        <p className="mt-2 text-sm text-muted">
          Browse and search the academic curriculum catalog.
        </p>
      </div>

      <section className="admin-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <h2 className="font-semibold text-heading">All curricula</h2>

            <p className="mt-1 text-sm text-muted">{result.pagination.total} matching records</p>
          </div>

          <form action="/curricula" method="GET" className="flex w-full max-w-md gap-2">
            <input
              type="search"
              name="search"
              aria-label="Search curricula"
              defaultValue={search}
              maxLength={100}
              placeholder="Search curricula..."
              className="admin-input min-w-0"
            />

            <button type="submit" className="admin-button">
              <Search size={17} />
              Search
            </button>
          </form>
        </div>

              {hasPermission(
        session.principal.permissions,
        ADMIN_PERMISSION.CURRICULUM_CREATE,
      ) && (
        <div className="flex justify-end">
          <Link
            href="/curricula/new"
            className="admin-button"
          >
            Create curriculum
          </Link>
        </div>
      )}

      <CurriculumTable items={result.items} />

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line p-6">
          <p className="text-sm text-muted">
            Page {result.pagination.page} of {Math.max(1, result.pagination.totalPages)}
          </p>

          <div className="flex gap-2">
            {result.pagination.hasPrevious && (
              <Link href={pageHref(page - 1)} className="admin-secondary-button">
                <ChevronLeft size={16} />
                Previous
              </Link>
            )}

            {result.pagination.hasNext && page < 1000 && (
              <Link href={pageHref(page + 1)} className="admin-secondary-button">
                Next
                <ChevronRight size={16} />
              </Link>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
