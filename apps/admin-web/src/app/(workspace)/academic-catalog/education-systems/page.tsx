import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Globe, Plus, Search } from 'lucide-react';

import { AdminPageHeader } from '@/components/admin-page-header';
import { AdminDataTable, type AdminTableColumn } from '@/components/admin-data-table';
import { AdminStatusIndicator } from '@/components/admin-status-indicator';
import { AdminEmptyState } from '@/components/admin-empty-state';
import { AdminTablePagination } from '@/components/admin-table-pagination';
import { CatalogRecordActions } from '@/components/academic-catalog/catalog-record-actions';

import {
  canManageCatalog,
  CATALOG_STATUSES,
  isCatalogStatus,
  type CatalogAction,
  type EducationSystem,
} from '@/lib/auth/academic-catalog';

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

  const allowed = (action: CatalogAction) =>
    canManageCatalog(permissions, 'education-systems', action);

  if (!allowed('read')) notFound();

  const query = await searchParams;

  const search =
    typeof query.search === 'string'
      ? query.search.trim().slice(0, 100)
      : '';

  const status = isCatalogStatus(query.status)
    ? query.status
    : undefined;

  const requestedPage =
    typeof query.page === 'string'
      ? Number(query.page)
      : 1;

  const page =
    Number.isSafeInteger(requestedPage) &&
    requestedPage >= 1 &&
    requestedPage <= 1000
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

  const columns: AdminTableColumn<EducationSystem>[] = [
    {
      key: 'name',
      label: 'Education system',
      render: (system) => (
        <div className="min-w-0 max-w-md space-y-1">
          <Link
            href={`${BASE}/${system.id}`}
            className="font-semibold break-words text-heading hover:text-primary"
          >
            {system.name}
          </Link>

          <p className="text-xs font-medium text-muted">
            {system.code}
          </p>
        </div>
      ),
    },
    {
      key: 'country',
      label: 'Country code',
      render: (system) => (
        <span className="text-sm text-slate-600">
          {system.countryCode ?? 'Not specified'}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (system) => (
        <AdminStatusIndicator status={system.status} />
      ),
    },
    {
      key: 'authorities',
      label: 'Authorities',
      align: 'right',
      render: (system) => (
        <span className="tabular-nums text-sm text-slate-600">
          {system.authorityCount}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (system) => (
        <div className="flex lg:justify-end">
          <CatalogRecordActions
            name={system.name}
            viewHref={`${BASE}/${system.id}`}
            editHref={
              allowed('update')
                ? `${BASE}/${system.id}/edit`
                : undefined
            }
            deleteAction={
              allowed('delete')
                ? removeEducationSystem.bind(null, system.id)
                : undefined
            }
            deletionBlocked={system.authorityCount > 0}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="vv-page min-w-0">
      <AdminPageHeader
        title="Education systems"
        description="Manage national and international education systems."
        icon={<Globe size={22} aria-hidden="true" />}
        breadcrumbs={[
          { label: 'Workspace', href: '/' },
          {
            label: 'Academic catalog',
            href: '/academic-catalog',
          },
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

      <section className="vv-panel min-w-0 overflow-hidden">
        <form
          key={`${search}:${status ?? ''}`}
          action={BASE}
          method="get"
          className="flex flex-wrap items-end gap-3 p-4"
        >
          <div className="vv-field w-full min-w-0 sm:w-64">
            <label className="vv-label" htmlFor="catalog-search">
              Search
            </label>

            <div className="relative">
              <Search
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                id="catalog-search"
                name="search"
                className="vv-input w-full pl-9"
                defaultValue={search}
                maxLength={100}
                placeholder="Search name or code"
              />
            </div>
          </div>

          <div className="vv-field min-w-36">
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
            Apply filters
          </button>

          {(search || status) && (
            <Link href={BASE} className="vv-button-ghost">
              Reset
            </Link>
          )}

          <span className="ml-auto self-center text-xs text-muted">
            {result.pagination.total} records
          </span>
        </form>

        <AdminDataTable
          label="Education systems"
          records={result.items}
          columns={columns}
          getKey={(system) => system.id}
          emptyState={
            <AdminEmptyState
              title={
                search || status
                  ? 'No matching records'
                  : 'No education systems available'
              }
              description={
                search || status
                  ? 'Try changing your search or status filter.'
                  : allowed('create')
                    ? 'Create your first education system to get started.'
                    : 'No education systems have been configured.'
              }
              actions={
                search || status ? (
                  <Link href={BASE} className="vv-button-secondary">
                    Reset filters
                  </Link>
                ) : allowed('create') ? (
                  <Link href={`${BASE}/new`} className="vv-button">
                    <Plus size={16} aria-hidden="true" />
                    Add system
                  </Link>
                ) : undefined
              }
            />
          }
        />

        <AdminTablePagination
          page={result.pagination.page}
          limit={result.pagination.limit}
          total={result.pagination.total}
          totalPages={result.pagination.totalPages}
          previousHref={
            result.pagination.hasPrevious && page > 1
              ? pageHref(page - 1)
              : undefined
          }
          nextHref={
            result.pagination.hasNext && page < 1000
              ? pageHref(page + 1)
              : undefined
          }
        />
      </section>
    </div>
  );
}
