import { notFound } from 'next/navigation';

import { AdminPageHeader } from '@/components/admin-page-header';
import { curriculumBreadcrumbs } from '@/components/curriculum-breadcrumbs';
import { CurriculumAuthoringForm } from '@/components/curriculum-authoring-form';

import { ADMIN_PERMISSION, hasPermission } from '@/lib/auth/permissions';

import { requireAdminSession } from '@/lib/server/session';

import { loadProgramCourseOptions } from '@/lib/server/program-course-options';

import { submitAuthoring } from '../authoring.actions';

export default async function NewCurriculumPage() {
  const session = await requireAdminSession();

  const permissions = session.principal.permissions;

  if (
    !hasPermission(permissions, ADMIN_PERMISSION.CURRICULUM_CREATE) ||
    !hasPermission(permissions, ADMIN_PERMISSION.CURRICULUM_READ)
  ) {
    notFound();
  }

  const courses = await loadProgramCourseOptions(session.token);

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

      <CurriculumAuthoringForm
        kind="curriculum"
        action={action}
        cancelHref="/curricula"
        courses={courses}
      />
    </div>
  );
}
