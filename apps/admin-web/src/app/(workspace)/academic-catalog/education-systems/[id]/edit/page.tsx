import { notFound } from 'next/navigation';

import { AdminPageHeader } from '@/components/admin-page-header';

import { EducationSystemForm } from '@/components/academic-catalog/education-system-form';

import { canManageCatalog } from '@/lib/auth/academic-catalog';

import { requireAdminSession } from '@/lib/server/session';

import { getEducationSystem, isCatalogId } from '@/lib/server/education-system-client';

import { ServiceError } from '@/lib/server/service-client';

import { submitEducationSystem } from '../../actions';

export default async function EditEducationSystemPage({
  params,
}: {
  readonly params: Promise<{ id: string }>;
}) {
  const session = await requireAdminSession();

  const permissions = session.principal.permissions;

  if (
    !canManageCatalog(permissions, 'education-systems', 'read') ||
    !canManageCatalog(permissions, 'education-systems', 'update')
  ) {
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

  return (
    <div className="vv-page min-w-0">
      <AdminPageHeader
        title="Edit education system"
        description={`Update ${system.name}.`}
        breadcrumbs={[
          { label: 'Workspace', href: '/' },
          { label: 'Academic catalog', href: '/academic-catalog' },
          {
            label: 'Education systems',
            href: '/academic-catalog/education-systems',
          },
          {
            label: system.name,
            href: `/academic-catalog/education-systems/${id}`,
          },
          { label: 'Edit' },
        ]}
      />

      <EducationSystemForm
        initial={system}
        action={submitEducationSystem.bind(null, id)}
        cancelHref={`/academic-catalog/education-systems/${id}`}
      />
    </div>
  );
}
