import { CurriculumCreateLink } from '@/components/curriculum-create-link';

import Link from 'next/link';

import { notFound } from 'next/navigation';

import { BookOpen, ChevronRight } from 'lucide-react';

import { AccessDenied } from '@/components/access-denied';

import { ExplorerPanel, ExplorerPagination, ExplorerRows } from '@/components/curriculum-explorer';

import {
  explorerSession,
  explorerRequest,
  explorerPage,
  ownedVersion,
} from '@/lib/server/curriculum-explorer';

import { listConcepts } from '@/lib/server/curriculum-client';

import { isUuid } from '@/lib/auth/admin-user.validation';

export default async function CurriculumConceptsPage({
  params,
  searchParams,
}: {
  params: Promise<{
    curriculumId: string;
    versionId: string;
  }>;
  searchParams: Promise<{
    page?: string | string[];
    unitId?: string | string[];
  }>;
}) {
  const { curriculumId, versionId } = await params;

  const session = await explorerSession(curriculumId, versionId);

  if (!session) {
    return <AccessDenied />;
  }

  const version = await ownedVersion(session.token, curriculumId, versionId);

  if (!version) {
    return <AccessDenied />;
  }

  const query = await searchParams;

  const unitId = query.unitId;

  if (unitId !== undefined && (typeof unitId !== 'string' || !isUuid(unitId))) {
    notFound();
  }

  const result = await explorerRequest(
    listConcepts(session.token, versionId, explorerPage(query.page), unitId),
  );

  if (!result) {
    return <AccessDenied />;
  }

  if (
    result.items.some(
      (item) =>
        item.curriculumVersionId !== versionId ||
        (unitId !== undefined && item.curriculumUnitId !== unitId),
    )
  ) {
    notFound();
  }

  const href = `/curricula/${curriculumId}/versions/${versionId}`;

  return (
    <ExplorerPanel title="Learning concepts" description={version.title} back={href}>
        <CurriculumCreateLink
          href={`/curricula/${curriculumId}/versions/${versionId}/concepts/new`}
          label="Create learning concept"
          operation="update"
          status={version.status}
        />

      {unitId && (
        <div className="flex items-center justify-between rounded-xl border border-line bg-canvas p-4">
          <p className="text-sm text-muted">Showing concepts for the selected learning unit.</p>

          <Link
            href={`${href}/concepts`}
            className="text-sm font-medium text-primary hover:underline"
          >
            Show all concepts
          </Link>
        </div>
      )}

      <ExplorerRows empty={result.items.length === 0}>
        {result.items.map((concept) => (
          <li key={concept.id}>
            <Link
              href={`${href}/concepts/${concept.id}`}
              className="flex items-center gap-4 rounded-xl px-3 py-5 hover:bg-canvas"
            >
              <span className="rounded-xl bg-primary-soft p-3 text-primary">
                <BookOpen size={22} />
              </span>

              <div className="min-w-0 flex-1">
                <h2 className="font-semibold text-heading">{concept.title}</h2>

                <p className="mt-1 text-sm text-muted">
                  {concept.code}
                  {' · '}
                  {concept.type}
                  {' · '}
                  {concept.difficulty}
                </p>

                <p className="mt-2 text-xs text-muted">
                  {concept.objectiveCount} objectives
                  {' · '}
                  {concept.experienceCount} experiences
                  {' · '}
                  {concept.prerequisiteCount} prerequisites
                </p>
              </div>

              <ChevronRight size={18} className="text-muted" />
            </Link>
          </li>
        ))}
      </ExplorerRows>

      <ExplorerPagination
        pagination={result.pagination}
        href={`${href}/concepts`}
        unitId={unitId}
      />
    </ExplorerPanel>
  );
}
