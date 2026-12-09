import { notFound } from 'next/navigation';

import { AccessDenied } from '@/components/access-denied';
import { CurriculumCreateLink } from '@/components/curriculum-create-link';
import { curriculumBreadcrumbs } from '@/components/curriculum-breadcrumbs';

import { ExplorerPanel, ExplorerStat } from '@/components/curriculum-explorer';

import { explorerSession, explorerRequest, ownedVersion } from '@/lib/server/curriculum-explorer';

import { getConcept } from '@/lib/server/curriculum-client';

function ConceptInformation({ label, value }: { readonly label: string; readonly value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{label}</dt>

      <dd className="mt-1.5 wrap-anywhere text-sm font-medium text-heading">{value}</dd>
    </div>
  );
}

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

  const base = `/curricula/${curriculumId}/versions/${versionId}/concepts`;

  return (
    <ExplorerPanel
      title={concept.title}
      description={`${version.title} · ${concept.unitTitle}`}
      back={base}
      backLabel="All concepts"
      breadcrumbs={curriculumBreadcrumbs({
        curriculumId,
        versionId,
        versionTitle: version.title,
        section: 'concepts',
        conceptId,
        conceptTitle: concept.title,
      })}
      actions={
        <CurriculumCreateLink
          href={`${base}/${conceptId}/objectives/new`}
          label="Create learning objective"
          operation="update"
          status={version.status}
        />
      }
    >
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <ExplorerStat label="Objectives" value={concept.objectiveCount} />

        <ExplorerStat label="Experiences" value={concept.experienceCount} />

        <ExplorerStat label="Prerequisites" value={concept.prerequisiteCount} />

        <ExplorerStat label="Translations" value={concept.translationCount} />
      </div>

      <section className="vv-card">
        <h2 className="text-base font-semibold text-heading">Concept information</h2>

        <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-5 border-t border-line pt-4 sm:grid-cols-2">
          <ConceptInformation label="Concept code" value={concept.code} />

          <ConceptInformation label="Learning unit" value={concept.unitTitle} />

          <ConceptInformation label="Concept type" value={concept.type.replaceAll('_', ' ')} />

          <ConceptInformation label="Difficulty" value={concept.difficulty.replaceAll('_', ' ')} />
        </dl>
      </section>

      <section className="vv-card">
        <h2 className="text-base font-semibold text-heading">Description</h2>

        <p className="mt-3 wrap-anywhere whitespace-pre-wrap text-sm leading-relaxed text-body">
          {concept.description ?? 'No description provided.'}
        </p>
      </section>
    </ExplorerPanel>
  );
}
