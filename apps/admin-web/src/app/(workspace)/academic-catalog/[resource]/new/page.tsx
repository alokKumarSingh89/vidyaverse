import Link from 'next/link';

import { notFound } from 'next/navigation';

import { AdminPageHeader } from '@/components/admin-page-header';

import { AcademicRecordForm } from '@/components/academic-catalog/academic-record-form';

import { canManageCatalog } from '@/lib/auth/academic-catalog';

import {
  getResourceConfig,
  isManagedResource,
  resourceHref,
} from '@/lib/academic-catalog/resource-config';

import { requireAdminSession } from '@/lib/server/session';

import { loadRelationOptions } from '@/lib/server/academic-record-client';

import { ServiceError } from '@/lib/server/service-client';

import { submitAcademicRecord } from '../actions';

export default async function NewAcademicRecordPage({
  params,
}: {
  readonly params: Promise<{ resource: string }>;
}) {
  const session = await requireAdminSession();

  const { resource } = await params;

  if (!isManagedResource(resource)) notFound();

  const permissions = session.principal.permissions;

  if (!canManageCatalog(permissions, resource, 'create')) {
    notFound();
  }

  const config = getResourceConfig(resource);
  const base = resourceHref(resource);

  const cancelHref = canManageCatalog(permissions, resource, 'read') ? base : '/academic-catalog';

  const options = await loadRelationOptions(session.token, permissions, resource).catch(
    (error: unknown) => {
      if (error instanceof ServiceError && error.status === 403) {
        return null;
      }

      throw error;
    },
  );

  return (
    <div className="vv-page min-w-0">
      <AdminPageHeader
        title={`Add ${config.singular.toLowerCase()}`}
        description={config.description}
        breadcrumbs={[
          { label: 'Workspace', href: '/' },
          { label: 'Academic catalog', href: '/academic-catalog' },
          { label: config.plural, href: cancelHref },
          { label: 'Add record' },
        ]}
      />

      {options === null ? (
        <section className="vv-panel vv-form-wide space-y-4 p-4">
          <div role="alert" className="vv-alert vv-alert-warning">
            You need read permission for the required parent resource. Contact your administrator.
          </div>

          <Link href={cancelHref} className="vv-button-secondary">
            Go back
          </Link>
        </section>
      ) : (
        <AcademicRecordForm
          config={config}
          action={submitAcademicRecord.bind(null, resource, null)}
          relationOptions={options}
          cancelHref={cancelHref}
        />
      )}
    </div>
  );
}
