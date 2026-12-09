import { AdminPageHeader } from '@/components/admin-page-header';
import { curriculumBreadcrumbs } from '@/components/curriculum-breadcrumbs';

import { notFound } from 'next/navigation';

import { ADMIN_PERMISSION, hasPermission } from '@/lib/auth/permissions';

import { requireAdminSession } from '@/lib/server/session';

import { CurriculumAuthoringForm } from '@/components/curriculum-authoring-form';

import { submitAuthoring } from '../authoring.actions';

export default async function NewCurriculumPage() {
  const session = await requireAdminSession();

  if (!hasPermission(session.principal.permissions, ADMIN_PERMISSION.CURRICULUM_CREATE)) {
    notFound();
  }

  const action = submitAuthoring.bind(null, {
    kind: 'curriculum',
  });

  return (
    <div className="vv-page min-w-0">
      <AdminPageHeader
        title="Create curriculum"
        description="Define a curriculum for an academic program course."
        breadcrumbs={curriculumBreadcrumbs({
          current: 'Create curriculum',
        })}
      />

      <CurriculumAuthoringForm kind="curriculum" action={action} cancelHref="/curricula" />
    </div>
  );
}
