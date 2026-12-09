import Link from 'next/link';

import { notFound } from 'next/navigation';

import { Library, Plus } from 'lucide-react';

import { AdminPageHeader } from '@/components/admin-page-header';

import { CatalogRecordActions } from '@/components/academic-catalog/catalog-record-actions';

import { canManageCatalog, isCatalogStatus, type CatalogAction } from '@/lib/auth/academic-catalog';

import {
  getResourceConfig,
  isManagedResource,
  resourceHref,
  STATUS_OPTIONS,
} from '@/lib/academic-catalog/resource-config';

import { requireAdminSession } from '@/lib/server/session';

import { listAcademicRecords } from '@/lib/server/academic-record-client';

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
    const query = new URLSearchParams({
      page: String(nextPage),
    });

    if (search) query.set('search', search);
    if (status) query.set('status', status);

    return `${base}?${query}`;
  }

  return (
    <div className="vv-page min-w-0">
      <AdminPageHeader
        title={config.plural}
        description={config.description}
        icon={<Library size={22} />}
        breadcrumbs={[
          { label: 'Workspace', href: '/' },
          { label: 'Academic catalog', href: '/academic-catalog' },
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

      <form method="get" action={base} className="vv-panel flex flex-wrap items-end gap-3 p-4">
        <div className="vv-field min-w-0 flex-1">
          <label className="vv-label" htmlFor="record-search">
            Search
          </label>

          <input
            id="record-search"
            name="search"
            className="vv-input"
            defaultValue={search}
            maxLength={100}
            placeholder="Search by name or code"
          />
        </div>

        <div className="vv-field">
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
          Search
        </button>

        {(search || status) && (
          <Link href={base} className="vv-button-ghost">
            Clear
          </Link>
        )}
      </form>

      {result.items.length === 0 ? (
        <div className="vv-panel space-y-2 p-6 text-center">
          <Library size={28} className="mx-auto text-muted" aria-hidden="true" />

          <h2 className="vv-card-title">No records found</h2>

          <p className="vv-help-text">Try another search or create a new record if permitted.</p>
        </div>
      ) : (
        <ul className="vv-panel divide-y divide-border">
          {result.items.map((record) => {
            const blocked = Object.values(record.dependencyCounts).some((count) => count > 0);

            return (
              <li
                key={record.id}
                className="flex flex-col gap-3 p-4 xl:flex-row xl:items-center xl:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                    <Library size={20} aria-hidden="true" />
                  </span>

                  <div className="min-w-0 space-y-1">
                    <Link
                      href={`${base}/${record.id}`}
                      className="font-semibold break-words text-heading hover:text-primary"
                    >
                      {record.name}
                    </Link>

                    <p className="vv-help-text">
                      {record.code} · {record.status}
                    </p>

                    {Object.values(record.relationLabels).map((label) => (
                      <p key={label} className="text-xs break-words text-muted">
                        {label}
                      </p>
                    ))}

                    <p className="text-xs text-muted">
                      {config.dependencies
                        .map(
                          (dependency) =>
                            `${dependency.label}: ${record.dependencyCounts[dependency.field]}`,
                        )
                        .join(' · ')}
                    </p>
                  </div>
                </div>

                <CatalogRecordActions
                  name={record.name}
                  viewHref={`${base}/${record.id}`}
                  editHref={allowed('update') ? `${base}/${record.id}/edit` : undefined}
                  deleteAction={
                    allowed('delete')
                      ? removeAcademicRecord.bind(null, resource, record.id)
                      : undefined
                  }
                  deletionBlocked={blocked}
                />
              </li>
            );
          })}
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
