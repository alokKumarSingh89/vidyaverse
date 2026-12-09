import Link from 'next/link';

import { notFound } from 'next/navigation';

import { Globe, Plus } from 'lucide-react';

import { AdminPageHeader } from '@/components/admin-page-header';

import { CatalogRecordActions } from '@/components/academic-catalog/catalog-record-actions';

import { canManageCatalog, CATALOG_STATUSES, isCatalogStatus } from '@/lib/auth/academic-catalog';

import { requireAdminSession } from '@/lib/server/session';

import { listEducationSystems } from '@/lib/server/education-system-client';

import { removeEducationSystem } from './actions';

const BASE = '/academic-catalog/education-systems';

interface Props {
  readonly searchParams: Promise<{
    page?: string | string[];
    search?: string | string[];
    status?: string | string[];
  }>;
}

export default async function EducationSystemsPage({ searchParams }: Props) {
  const session = await requireAdminSession();

  const permissions = session.principal.permissions;

  const allowed = (action: 'read' | 'create' | 'update' | 'delete') =>
    canManageCatalog(permissions, 'education-systems', action);

  if (!allowed('read')) notFound();

  const query = await searchParams;

  const search = typeof query.search === 'string' ? query.search.trim().slice(0, 100) : '';

  const status = isCatalogStatus(query.status) ? query.status : undefined;

  const requestedPage = typeof query.page === 'string' ? Number(query.page) : 1;

  const page =
    Number.isSafeInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 1000
      ? requestedPage
      : 1;

  const result = await listEducationSystems(session.token, {
    page,
    search,
    status,
  });

  function pageHref(nextPage: number) {
    const params = new URLSearchParams({
      page: String(nextPage),
    });

    if (search) params.set('search', search);
    if (status) params.set('status', status);

    return `${BASE}?${params}`;
  }

  return (
    <div className="vv-page min-w-0">
      <AdminPageHeader
        title="Education systems"
        description="Manage national and international education systems."
        icon={<Globe size={22} />}
        breadcrumbs={[
          { label: 'Workspace', href: '/' },
          { label: 'Academic catalog', href: '/academic-catalog' },
          { label: 'Education systems' },
        ]}
        actions={
          allowed('create') && (
            <Link href={`${BASE}/new`} className="vv-button">
              <Plus size={16} aria-hidden="true" />
              Add system
            </Link>
          )
        }
      />

      <form action={BASE} method="get" className="vv-panel flex flex-wrap items-end gap-3 p-4">
        <div className="vv-field min-w-0 flex-1">
          <label className="vv-label" htmlFor="catalog-search">
            Search
          </label>
          <input
            id="catalog-search"
            name="search"
            className="vv-input"
            defaultValue={search}
            maxLength={100}
            placeholder="Search by name or code"
          />
        </div>

        <div className="vv-field">
          <label className="vv-label" htmlFor="catalog-status">
            Status
          </label>
          <select
            id="catalog-status"
            name="status"
            className="vv-select"
            defaultValue={status ?? ''}
          >
            <option value="">All statuses</option>
            {CATALOG_STATUSES.map((value) => (
              <option key={value} value={value}>
                {value[0] + value.slice(1).toLowerCase()}
              </option>
            ))}
          </select>
        </div>

        <button type="submit" className="vv-button-secondary">
          Search
        </button>

        {(search || status) && (
          <Link href={BASE} className="vv-button-ghost">
            Clear
          </Link>
        )}
      </form>

      {result.items.length === 0 ? (
        <div className="vv-panel space-y-2 p-6 text-center">
          <Globe size={28} className="mx-auto text-muted" aria-hidden="true" />
          <h2 className="vv-card-title">No education systems found</h2>
          <p className="vv-help-text">Try another search or add an education system.</p>
        </div>
      ) : (
        <ul className="vv-panel divide-y divide-border">
          {result.items.map((system) => (
            <li
              key={system.id}
              className="flex flex-col gap-3 p-4 xl:flex-row xl:items-center xl:justify-between"
            >
              <div className="flex min-w-0 items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <Globe size={20} aria-hidden="true" />
                </span>

                <div className="min-w-0 space-y-1">
                  <Link
                    href={`${BASE}/${system.id}`}
                    className="font-semibold break-words text-heading hover:text-primary"
                  >
                    {system.name}
                  </Link>

                  <p className="vv-help-text">
                    {system.code} · {system.countryCode ?? 'No country'}
                  </p>

                  <p className="text-xs text-muted">
                    {system.authorityCount} academic authorities · {system.status}
                  </p>
                </div>
              </div>

              <CatalogRecordActions
                name={system.name}
                viewHref={`${BASE}/${system.id}`}
                editHref={allowed('update') ? `${BASE}/${system.id}/edit` : undefined}
                deleteAction={
                  allowed('delete') ? removeEducationSystem.bind(null, system.id) : undefined
                }
                deletionBlocked={system.authorityCount > 0}
              />
            </li>
          ))}
        </ul>
      )}

      <div className="vv-panel flex flex-wrap items-center justify-between gap-3 p-4">
        <p className="text-sm text-muted">
          Page {page} of {Math.max(1, result.pagination.totalPages)}
          {' · '}
          {result.pagination.total} records
        </p>

        <div className="flex gap-2">
          {result.pagination.hasPrevious && (
            <Link href={pageHref(page - 1)} className="vv-button-secondary">
              Previous
            </Link>
          )}

          {result.pagination.hasNext && page < 1000 && (
            <Link href={pageHref(page + 1)} className="vv-button-secondary">
              Next
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
