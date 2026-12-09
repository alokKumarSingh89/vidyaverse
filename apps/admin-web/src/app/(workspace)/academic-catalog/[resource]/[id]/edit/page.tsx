import { notFound } from 'next/navigation';

import { AdminPageHeader } from '@/components/admin-page-header';

import { AcademicRecordForm } from '@/components/academic-catalog/academic-record-form';

import { canManageCatalog } from '@/lib/auth/academic-catalog';

import {
  getResourceConfig,
  isManagedResource,
  resourceHref,
} from '@/lib/academic-catalog/resource-config';

import { isRecordId } from '@/lib/academic-catalog/record-validation';

import { requireAdminSession } from '@/lib/server/session';

import { getAcademicRecord, loadRelationOptions } from '@/lib/server/academic-record-client';

import { ServiceError } from '@/lib/server/service-client';

import { submitAcademicRecord } from '../../actions';

export default async function EditAcademicRecordPage({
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

  if (
    !canManageCatalog(permissions, resource, 'read') ||
    !canManageCatalog(permissions, resource, 'update')
  ) {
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

  const options = await loadRelationOptions(session.token, permissions, resource, record);

  return (
    <div className="vv-page min-w-0">
      <AdminPageHeader
        title={`Edit ${config.singular.toLowerCase()}`}
        description={`Update ${record.name}.`}
        breadcrumbs={[
          { label: 'Workspace', href: '/' },
          { label: 'Academic catalog', href: '/academic-catalog' },
          { label: config.plural, href: base },
          { label: record.name, href: `${base}/${id}` },
          { label: 'Edit' },
        ]}
      />

      <AcademicRecordForm
        config={config}
        initial={record.values}
        relationOptions={options}
        action={submitAcademicRecord.bind(null, resource, id)}
        cancelHref={`${base}/${id}`}
      />
    </div>
  );
}
