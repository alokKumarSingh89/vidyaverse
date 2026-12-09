import Link from 'next/link';

import { Plus } from 'lucide-react';

import { AdminPageHeader } from '@/components/admin-page-header';
import { CurriculumPagination } from '@/components/curriculum-pagination';
import { CurriculumSearch } from '@/components/curriculum-search';
import { CurriculumTable } from '@/components/curriculum-table';

import { ADMIN_PERMISSION, hasPermission } from '@/lib/auth/permissions';

import { requireAdminSession } from '@/lib/server/session';
import { listCurricula } from '@/lib/server/curriculum-client';

type SearchParameters = {
  page?: string | string[];
  search?: string | string[];
};

const PAGE_SIZE = 20;

export default async function CurriculaPage({
  searchParams,
}: {
  searchParams: Promise<SearchParameters>;
}) {
  const session = await requireAdminSession();

  const params = await searchParams;

  const requestedPage = typeof params.page === 'string' ? Number(params.page) : 1;

  const page =
    Number.isSafeInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 1000
      ? requestedPage
      : 1;

  const search = typeof params.search === 'string' ? params.search.trim().slice(0, 100) : '';

  const result = await listCurricula(session.token, {
    page,
    limit: PAGE_SIZE,
    search,
  });

  const canCreate = hasPermission(
    session.principal.permissions,
    ADMIN_PERMISSION.CURRICULUM_CREATE,
  );

  return (
    <div className="vv-page min-w-0">
      <AdminPageHeader
        title="Curricula"
        description="Manage academic curricula and learning content."
        breadcrumbs={[
          {
            label: 'Workspace',
            href: '/',
          },
          {
            label: 'Curriculum',
          },
        ]}
        actions={
          canCreate ? (
            <Link href="/curricula/new" className="vv-button">
              <Plus size={17} aria-hidden="true" />
              Create curriculum
            </Link>
          ) : undefined
        }
      />

      <section
        aria-labelledby="curriculum-list-heading"
        className="vv-panel min-w-0 overflow-hidden"
      >
        <div className="flex min-w-0 flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between lg:p-5">
          <div className="min-w-0">
            <h2 id="curriculum-list-heading" className="text-base font-semibold text-heading">
              {search ? 'Search results' : 'All curricula'}
            </h2>

            <p className="mt-1 text-sm text-muted">
              {result.pagination.total} {result.pagination.total === 1 ? 'curriculum' : 'curricula'}
              {search ? ' found' : ' in the catalog'}
            </p>
          </div>

          <CurriculumSearch search={search} />
        </div>

        {search && (
          <div className="border-t border-line bg-surface-muted px-4 py-3 text-sm text-muted lg:px-5">
            Search: <span className="wrap-anywhere font-medium text-heading">{search}</span>
          </div>
        )}

        <CurriculumTable items={result.items} search={search} />

        <CurriculumPagination
          page={result.pagination.page}
          totalPages={result.pagination.totalPages}
          total={result.pagination.total}
          itemCount={result.items.length}
          limit={PAGE_SIZE}
          search={search}
          hasPrevious={result.pagination.hasPrevious}
          hasNext={result.pagination.hasNext}
        />
      </section>
    </div>
  );
}
