import { notFound } from 'next/navigation';

import { AdminPageHeader } from '@/components/admin-page-header';

import { CatalogRecordActions } from '@/components/academic-catalog/catalog-record-actions';

import { canManageCatalog } from '@/lib/auth/academic-catalog';

import { requireAdminSession } from '@/lib/server/session';

import { getEducationSystem, isCatalogId } from '@/lib/server/education-system-client';

import { ServiceError } from '@/lib/server/service-client';

import { removeEducationSystem } from '../actions';

export default async function EducationSystemDetailsPage({
  params,
}: {
  readonly params: Promise<{ id: string }>;
}) {
  const session = await requireAdminSession();

  const permissions = session.principal.permissions;

  if (!canManageCatalog(permissions, 'education-systems', 'read')) {
    notFound();
  }

  const { id } = await params;

  if (!isCatalogId(id)) notFound();

  const system = await getEducationSystem(session.token, id).catch((error: unknown) => {
    if (error instanceof ServiceError && error.status === 404) {
      notFound();
    }

    throw error;
  });

  const canEdit = canManageCatalog(permissions, 'education-systems', 'update');

  const canDelete = canManageCatalog(permissions, 'education-systems', 'delete');

  return (
    <div className="vv-page min-w-0">
      <AdminPageHeader
        title={system.name}
        description="Education system information and relationships."
        breadcrumbs={[
          { label: 'Workspace', href: '/' },
          { label: 'Academic catalog', href: '/academic-catalog' },
          {
            label: 'Education systems',
            href: '/academic-catalog/education-systems',
          },
          { label: system.name },
        ]}
        actions={
          <CatalogRecordActions
            name={system.name}
            editHref={canEdit ? `/academic-catalog/education-systems/${id}/edit` : undefined}
            deleteAction={canDelete ? removeEducationSystem.bind(null, id) : undefined}
            deletionBlocked={system.authorityCount > 0}
          />
        }
      />

      <section className="vv-panel vv-card space-y-5">
        <h2 className="vv-section-title">System information</h2>

        <dl className="grid gap-5 sm:grid-cols-2">
          {[
            ['Code', system.code],
            ['Country', system.countryCode ?? 'Not specified'],
            ['Status', system.status],
            ['Academic authorities', String(system.authorityCount)],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="vv-help-text">{label}</dt>
              <dd className="mt-1 font-medium break-words">{value}</dd>
            </div>
          ))}
        </dl>

        <div>
          <h3 className="vv-card-title">Description</h3>
          <p className="mt-2 text-sm break-words text-muted">
            {system.description ?? 'No description provided.'}
          </p>
        </div>
      </section>

      {system.authorityCount > 0 && (
        <div className="vv-alert vv-alert-info">
          This system cannot be deleted because academic authorities reference it.
        </div>
      )}
    </div>
  );
}
