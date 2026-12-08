import { notFound } from 'next/navigation';

import {
  ADMIN_PERMISSION,
  hasPermission,
} from '@/lib/auth/permissions';

import { isUuid } from '@/lib/auth/admin-user.validation';

import { requireAdminSession } from '@/lib/server/session';

import { listVersions } from '@/lib/server/curriculum-client';

import { explorerRequest } from '@/lib/server/curriculum-explorer';

import { CurriculumAuthoringForm } from '@/components/curriculum-authoring-form';

import { submitAuthoring } from '../../../authoring.actions';

interface Props {
  readonly params: Promise<{
    curriculumId: string;
  }>;
}

export default async function NewVersionPage({
  params,
}: Props) {
  const { curriculumId } = await params;

  const session = await requireAdminSession();

  if (
    !isUuid(curriculumId) ||
    !hasPermission(
      session.principal.permissions,
      ADMIN_PERMISSION.CURRICULUM_CREATE,
    )
  ) {
    notFound();
  }

  const versions = await explorerRequest(
    listVersions(session.token, curriculumId),
  );

  if (!versions) {
    notFound();
  }

  const action = submitAuthoring.bind(null, {
    kind: 'version',
    curriculumId,
  });

  return (
    <div className="space-y-7">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold text-heading">
          Create draft version
        </h1>

        <p className="text-sm text-muted">
          Version numbering is assigned automatically.
        </p>
      </header>

      <CurriculumAuthoringForm
        kind="version"
        action={action}
        cancelHref={
          `/curricula/${curriculumId}/versions`
        }
      />
    </div>
  );
}
