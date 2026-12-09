import { AdminPageHeader } from '@/components/admin-page-header';
import { curriculumBreadcrumbs } from '@/components/curriculum-breadcrumbs';

import { notFound } from 'next/navigation';

import { ADMIN_PERMISSION, hasPermission } from '@/lib/auth/permissions';

import { isUuid } from '@/lib/auth/admin-user.validation';

import { requireAdminSession } from '@/lib/server/session';

import { getConcept, getVersion } from '@/lib/server/curriculum-client';

import { explorerRequest } from '@/lib/server/curriculum-explorer';

import { loadAuthoringUnits } from '@/lib/server/curriculum-authoring-options';

import { submitAuthoring } from '@/app/(workspace)/curricula/authoring.actions';

import { CurriculumAuthoringForm } from './curriculum-authoring-form';

interface Props {
  readonly kind: 'unit' | 'concept' | 'objective';
  readonly curriculumId: string;
  readonly versionId: string;
  readonly conceptId?: string;
}

export async function CurriculumContentAuthoringPage({
  kind,
  curriculumId,
  versionId,
  conceptId,
}: Props) {
  const session = await requireAdminSession();

  if (
    !hasPermission(session.principal.permissions, ADMIN_PERMISSION.CURRICULUM_UPDATE) ||
    !isUuid(curriculumId) ||
    !isUuid(versionId)
  ) {
    notFound();
  }

  const version = await explorerRequest(getVersion(session.token, versionId));

  if (
    !version ||
    version.curriculumId !== curriculumId ||
    version.id !== versionId ||
    version.status !== 'DRAFT'
  ) {
    notFound();
  }

  const base = `/curricula/${curriculumId}/versions/${versionId}`;

  let cancelHref = `${base}/units`;
  let conceptTitle: string | undefined;

  if (kind === 'concept') {
    cancelHref = `${base}/concepts`;
  }

  if (kind === 'objective') {
    if (!conceptId || !isUuid(conceptId)) {
      notFound();
    }

    const concept = await explorerRequest(getConcept(session.token, versionId, conceptId));

    if (!concept || concept.id !== conceptId || concept.curriculumVersionId !== versionId) {
      notFound();
    }

    conceptTitle = concept.title;
    cancelHref = `${base}/concepts/${conceptId}`;
  }

  const units = kind === 'objective' ? [] : await loadAuthoringUnits(session.token, versionId);

  const action = submitAuthoring.bind(null, {
    kind,
    curriculumId,
    versionId,
    ...(conceptId ? { conceptId } : {}),
  });

  const labels = {
    unit: 'learning unit',
    concept: 'learning concept',
    objective: 'learning objective',
  };

  return (
    <div className="vv-page min-w-0">
      <AdminPageHeader
        title={`Create ${labels[kind]}`}
        description={`${version.curriculum.name} · Version ${version.version}`}
        breadcrumbs={curriculumBreadcrumbs({
          curriculumId,
          versionId,
          versionTitle: version.title,
          section: kind === 'unit' ? 'units' : 'concepts',
          conceptId: kind === 'objective' ? conceptId : undefined,
          conceptTitle,
          current: `Create ${labels[kind]}`,
        })}
      />

      <CurriculumAuthoringForm kind={kind} action={action} cancelHref={cancelHref} units={units} />
    </div>
  );
}
