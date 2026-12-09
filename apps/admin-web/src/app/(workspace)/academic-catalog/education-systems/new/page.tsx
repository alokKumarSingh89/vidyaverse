import { notFound } from 'next/navigation';

import { AdminPageHeader } from '@/components/admin-page-header';

import { EducationSystemForm } from '@/components/academic-catalog/education-system-form';

import { canManageCatalog } from '@/lib/auth/academic-catalog';

import { requireAdminSession } from '@/lib/server/session';

import { submitEducationSystem } from '../actions';

export default async function NewEducationSystemPage() {
  const session = await requireAdminSession();

  if (!canManageCatalog(session.principal.permissions, 'education-systems', 'create')) {
    notFound();
  }

  return (
    <div className="vv-page min-w-0">
      <AdminPageHeader
        title="Add education system"
        description="Create a national or international education system."
        breadcrumbs={[
          { label: 'Workspace', href: '/' },
          { label: 'Academic catalog', href: '/academic-catalog' },
          {
            label: 'Education systems',
            href: '/academic-catalog/education-systems',
          },
          { label: 'Add education system' },
        ]}
      />

      <EducationSystemForm
        action={submitEducationSystem.bind(null, null)}
        cancelHref="/academic-catalog"
      />
    </div>
  );
}
