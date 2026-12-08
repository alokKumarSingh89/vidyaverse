import { CurriculumCreateLink } from '@/components/curriculum-create-link';

import { notFound } from 'next/navigation';

import { AccessDenied } from '@/components/access-denied';

import { ExplorerPanel, ExplorerStat } from '@/components/curriculum-explorer';

import { explorerSession, explorerRequest, ownedVersion } from '@/lib/server/curriculum-explorer';

import { getConcept } from '@/lib/server/curriculum-client';

export default async function CurriculumConceptPage({
  params,
}: {
  params: Promise<{
    curriculumId: string;
    versionId: string;
    conceptId: string;
  }>;
}) {
  const { curriculumId, versionId, conceptId } = await params;

  const session = await explorerSession(curriculumId, versionId, conceptId);

  if (!session) {
    return <AccessDenied />;
  }

  const version = await ownedVersion(session.token, curriculumId, versionId);

  if (!version) {
    return <AccessDenied />;
  }

  const concept = await explorerRequest(getConcept(session.token, versionId, conceptId));

  if (!concept) {
    return <AccessDenied />;
  }

  if (concept.id !== conceptId || concept.curriculumVersionId !== versionId) {
    notFound();
  }

  return (
    <ExplorerPanel
      title={concept.title}
      description={`${version.title} · ${concept.unitTitle}`}
      back={`/curricula/${curriculumId}/versions/${versionId}/concepts`}
    >
        <CurriculumCreateLink
          href={`/curricula/${curriculumId}/versions/${versionId}/concepts/${conceptId}/objectives/new`}
          label="Create learning objective"
          operation="update"
          status={version.status}
        />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <ExplorerStat label="Objectives" value={concept.objectiveCount} />

        <ExplorerStat label="Experiences" value={concept.experienceCount} />

        <ExplorerStat label="Prerequisites" value={concept.prerequisiteCount} />

        <ExplorerStat label="Translations" value={concept.translationCount} />
      </div>

      <section className="rounded-xl border border-line p-5">
        <h2 className="font-semibold text-heading">Concept information</h2>

        <dl className="mt-5 grid gap-5 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-muted">Concept code</dt>

            <dd className="mt-1 font-medium text-heading">{concept.code}</dd>
          </div>

          <div>
            <dt className="text-sm text-muted">Learning unit</dt>

            <dd className="mt-1 font-medium text-heading">{concept.unitTitle}</dd>
          </div>

          <div>
            <dt className="text-sm text-muted">Concept type</dt>

            <dd className="mt-1 font-medium text-heading">{concept.type}</dd>
          </div>

          <div>
            <dt className="text-sm text-muted">Difficulty</dt>

            <dd className="mt-1 font-medium text-heading">{concept.difficulty}</dd>
          </div>
        </dl>
      </section>

      <section className="rounded-xl border border-line p-5">
        <h2 className="font-semibold text-heading">Description</h2>

        <p className="mt-3 text-sm leading-relaxed text-muted">
          {concept.description ?? 'No description provided.'}
        </p>
      </section>
    </ExplorerPanel>
  );
}
