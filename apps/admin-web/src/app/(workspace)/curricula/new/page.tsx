import { notFound } from 'next/navigation';

import {
  ADMIN_PERMISSION,
  hasPermission,
} from '@/lib/auth/permissions';

import { requireAdminSession } from '@/lib/server/session';

import { CurriculumAuthoringForm } from '@/components/curriculum-authoring-form';

import { submitAuthoring } from '../authoring.actions';

export default async function NewCurriculumPage() {
  const session = await requireAdminSession();

  if (
    !hasPermission(
      session.principal.permissions,
      ADMIN_PERMISSION.CURRICULUM_CREATE,
    )
  ) {
    notFound();
  }

  const action = submitAuthoring.bind(null, {
    kind: 'curriculum',
  });

  return (
    <div className="space-y-7">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold text-heading">
          Create curriculum
        </h1>

        <p className="text-sm text-muted">
          Define a curriculum for an academic program course.
        </p>
      </header>

      <CurriculumAuthoringForm
        kind="curriculum"
        action={action}
        cancelHref="/curricula"
      />
    </div>
  );
}
