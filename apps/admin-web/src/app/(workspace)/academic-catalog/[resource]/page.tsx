import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Library, Plus, Search } from 'lucide-react';

import { AdminPageHeader } from '@/components/admin-page-header';
import { AdminDataTable, type AdminTableColumn } from '@/components/admin-data-table';
import { AdminStatusIndicator } from '@/components/admin-status-indicator';
import { AdminEmptyState } from '@/components/admin-empty-state';
import { AdminTablePagination } from '@/components/admin-table-pagination';
import { CatalogRecordActions } from '@/components/academic-catalog/catalog-record-actions';

import { canManageCatalog, isCatalogStatus, type CatalogAction } from '@/lib/auth/academic-catalog';

import {
  getResourceConfig,
  isManagedResource,
  resourceHref,
  STATUS_OPTIONS,
} from '@/lib/academic-catalog/resource-config';

import { requireAdminSession } from '@/lib/server/session';

import { listAcademicRecords, type AcademicRecord } from '@/lib/server/academic-record-client';

import { removeAcademicRecord } from './actions';

interface Props {
  readonly params: Promise<{ resource: string }>;
  readonly searchParams: Promise<{
    page?: string | string[];
    search?: string | string[];
    status?: string | string[];
  }>;
}

export default async function AcademicRecordsPage({ params, searchParams }: Props) {
  const session = await requireAdminSession();
  const { resource } = await params;

  if (!isManagedResource(resource)) notFound();

  const config = getResourceConfig(resource);
  const base = resourceHref(resource);
  const permissions = session.principal.permissions;

  const allowed = (action: CatalogAction) => canManageCatalog(permissions, resource, action);

  if (!allowed('read')) notFound();

  const query = await searchParams;

  const search = typeof query.search === 'string' ? query.search.trim().slice(0, 100) : '';

  const status = isCatalogStatus(query.status) ? query.status : undefined;

  const requestedPage = typeof query.page === 'string' ? Number(query.page) : 1;

  const page =
    Number.isSafeInteger(requestedPage) && requestedPage >= 1 && requestedPage <= 1000
      ? requestedPage
      : 1;

  const result = await listAcademicRecords(session.token, resource, { page, search, status });

  function pageHref(nextPage: number) {
    const params = new URLSearchParams({
      page: String(nextPage),
    });

    if (search) params.set('search', search);
    if (status) params.set('status', status);

    return `${base}?${params}`;
  }

  const columns: AdminTableColumn<AcademicRecord>[] = [
    {
      key: 'name',
      label: config.singular,
      render: (record) => (
        <div className="min-w-0 max-w-md space-y-1">
          <Link
            href={`${base}/${record.id}`}
            className="font-semibold break-words text-heading hover:text-primary"
          >
            {record.name}
          </Link>

          <p className="text-xs font-medium text-muted">{record.code}</p>

          {Object.entries(record.relationLabels).map(([key, label]) => (
            <p key={key} className="text-xs break-words text-muted">
              {label}
            </p>
          ))}
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (record) => <AdminStatusIndicator status={record.status} />,
    },
    ...config.dependencies.map((dependency): AdminTableColumn<AcademicRecord> => ({
      key: dependency.field,
      label: dependency.label,
      align: 'right',
      render: (record) => (
        <span className="tabular-nums text-sm text-slate-600">
          {record.dependencyCounts[dependency.field]}
        </span>
      ),
    })),
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (record) => (
        <div className="flex lg:justify-end">
          <CatalogRecordActions
            name={record.name}
            viewHref={`${base}/${record.id}`}
            editHref={allowed('update') ? `${base}/${record.id}/edit` : undefined}
            deleteAction={
              allowed('delete') ? removeAcademicRecord.bind(null, resource, record.id) : undefined
            }
            deletionBlocked={Object.values(record.dependencyCounts).some((count) => count > 0)}
          />
        </div>
      ),
    },
  ];

  return (
    <div className="vv-page min-w-0">
      <AdminPageHeader
        title={config.plural}
        description={config.description}
        icon={<Library size={22} aria-hidden="true" />}
        breadcrumbs={[
          { label: 'Workspace', href: '/' },
          {
            label: 'Academic catalog',
            href: '/academic-catalog',
          },
          { label: config.plural },
        ]}
        actions={
          allowed('create') && (
            <Link href={`${base}/new`} className="vv-button">
              <Plus size={16} aria-hidden="true" />
              Add {config.singular.toLowerCase()}
            </Link>
          )
        }
      />

      <section className="vv-panel min-w-0 overflow-hidden">
        <form
          key={`${search}:${status ?? ''}`}
          method="get"
          action={base}
          className="flex flex-wrap items-end gap-3 p-4"
        >
          <div className="vv-field w-full min-w-0 sm:w-64">
            <label className="vv-label" htmlFor="record-search">
              Search
            </label>

            <div className="relative">
              <Search
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />

              <input
                id="record-search"
                name="search"
                className="vv-input w-full pl-9"
                defaultValue={search}
                maxLength={100}
                placeholder="Search name or code"
              />
            </div>
          </div>

          <div className="vv-field min-w-36">
            <label className="vv-label" htmlFor="record-status">
              Status
            </label>

            <select
              id="record-status"
              name="status"
              className="vv-select"
              defaultValue={status ?? ''}
            >
              <option value="">All statuses</option>

              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <button type="submit" className="vv-button-secondary">
            Apply filters
          </button>

          {(search || status) && (
            <Link href={base} className="vv-button-ghost">
              Reset
            </Link>
          )}

          <span className="ml-auto self-center text-xs text-muted">
            {result.pagination.total} records
          </span>
        </form>

        <AdminDataTable
          label={config.plural}
          records={result.items}
          columns={columns}
          getKey={(record) => record.id}
          emptyState={
            <AdminEmptyState
              title={search || status ? 'No matching records' : 'No records available'}
              description={
                search || status
                  ? 'Try changing your search or status filter.'
                  : `Create your first ${config.singular.toLowerCase()} to get started.`
              }
              actions={
                search || status ? (
                  <Link href={base} className="vv-button-secondary">
                    Reset filters
                  </Link>
                ) : allowed('create') ? (
                  <Link href={`${base}/new`} className="vv-button">
                    <Plus size={16} aria-hidden="true" />
                    Add {config.singular.toLowerCase()}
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
          previousHref={result.pagination.hasPrevious && page > 1 ? pageHref(page - 1) : undefined}
          nextHref={result.pagination.hasNext && page < 1000 ? pageHref(page + 1) : undefined}
        />
      </section>
    </div>
  );
}
