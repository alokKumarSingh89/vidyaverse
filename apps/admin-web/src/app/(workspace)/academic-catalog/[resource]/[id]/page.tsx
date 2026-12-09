import { notFound } from 'next/navigation';

import { AdminPageHeader } from '@/components/admin-page-header';

import { CatalogRecordActions } from '@/components/academic-catalog/catalog-record-actions';

import { canManageCatalog } from '@/lib/auth/academic-catalog';

import {
  getResourceConfig,
  isManagedResource,
  resourceHref,
} from '@/lib/academic-catalog/resource-config';

import { formatCatalogValue, isRecordId } from '@/lib/academic-catalog/record-validation';

import { requireAdminSession } from '@/lib/server/session';

import { getAcademicRecord } from '@/lib/server/academic-record-client';

import { ServiceError } from '@/lib/server/service-client';

import { removeAcademicRecord } from '../actions';

export default async function AcademicRecordDetailsPage({
  params,
}: {
  readonly params: Promise<{
    resource: string;
    id: string;
  }>;
}) {
  const session = await requireAdminSession();

  const { resource, id } = await params;

  if (!isManagedResource(resource) || !isRecordId(id)) {
    notFound();
  }

  const permissions = session.principal.permissions;

  if (!canManageCatalog(permissions, resource, 'read')) {
    notFound();
  }

  const config = getResourceConfig(resource);
  const base = resourceHref(resource);

  const record = await getAcademicRecord(session.token, resource, id).catch((error: unknown) => {
    if (error instanceof ServiceError && error.status === 404) {
      notFound();
    }

    throw error;
  });

  const blocked = Object.values(record.dependencyCounts).some((count) => count > 0);

  return (
    <div className="vv-page min-w-0">
      <AdminPageHeader
        title={record.name}
        description={`${config.singular} information and relationships.`}
        breadcrumbs={[
          { label: 'Workspace', href: '/' },
          { label: 'Academic catalog', href: '/academic-catalog' },
          { label: config.plural, href: base },
          { label: record.name },
        ]}
        actions={
          <CatalogRecordActions
            name={record.name}
            editHref={
              canManageCatalog(permissions, resource, 'update') ? `${base}/${id}/edit` : undefined
            }
            deleteAction={
              canManageCatalog(permissions, resource, 'delete')
                ? removeAcademicRecord.bind(null, resource, id)
                : undefined
            }
            deletionBlocked={blocked}
          />
        }
      />

      <section className="vv-panel space-y-5 p-4 sm:p-6">
        <h2 className="vv-section-title">Record information</h2>

        <dl className="grid gap-5 sm:grid-cols-2">
          {config.fields.map((field) => {
            const value =
              record.relationLabels[field.name] ??
              field.options?.find((option) => option.value === record.values[field.name])?.label ??
              formatCatalogValue(record.values[field.name]);

            return (
              <div
                key={field.name}
                className={field.kind === 'textarea' ? 'min-w-0 sm:col-span-2' : 'min-w-0'}
              >
                <dt className="vv-help-text">{field.label}</dt>
                <dd className="mt-1 font-medium break-words">{value}</dd>
              </div>
            );
          })}
        </dl>
      </section>

      <section className="vv-panel space-y-4 p-4 sm:p-6">
        <h2 className="vv-section-title">Related records</h2>

        <dl className="grid gap-4 sm:grid-cols-2">
          {config.dependencies.map((dependency) => (
            <div key={dependency.field}>
              <dt className="vv-help-text">{dependency.label}</dt>
              <dd className="mt-1 text-xl font-semibold">
                {record.dependencyCounts[dependency.field]}
              </dd>
            </div>
          ))}
        </dl>

        {blocked && (
          <p className="vv-help-text">
            Permanent deletion is unavailable while related academic records reference this record.
          </p>
        )}
      </section>
    </div>
  );
}
