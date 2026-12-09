import { notFound } from 'next/navigation';

import { AdminPageHeader } from '@/components/admin-page-header';
import { EducationSystemForm } from '@/components/academic-catalog/education-system-form';

import { canManageCatalog } from '@/lib/auth/academic-catalog';
import { requireAdminSession } from '@/lib/server/session';

import { submitEducationSystem } from '../actions';

export default async function NewEducationSystemPage() {
  const session = await requireAdminSession();
  const permissions = session.principal.permissions;

  if (!canManageCatalog(permissions, 'education-systems', 'create')) {
    notFound();
  }

  const cancelHref = canManageCatalog(
    permissions,
    'education-systems',
    'read',
  )
    ? '/academic-catalog/education-systems'
    : '/academic-catalog';

  return (
    <div className="vv-page min-w-0">
      <AdminPageHeader
        title="Add education system"
        description="Create a national or international education system."
        breadcrumbs={[
          { label: 'Workspace', href: '/' },
          {
            label: 'Academic catalog',
            href: '/academic-catalog',
          },
          {
            label: 'Education systems',
            href: cancelHref,
          },
          { label: 'Add education system' },
        ]}
      />

      <EducationSystemForm
        action={submitEducationSystem.bind(null, null)}
        cancelHref={cancelHref}
      />
    </div>
  );
}
