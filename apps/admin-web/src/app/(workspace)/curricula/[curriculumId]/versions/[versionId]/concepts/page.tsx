import Link from 'next/link';

import { notFound } from 'next/navigation';

import { BookOpen, ChevronRight, Filter, X } from 'lucide-react';

import { AccessDenied } from '@/components/access-denied';
import { CurriculumCreateLink } from '@/components/curriculum-create-link';
import { curriculumBreadcrumbs } from '@/components/curriculum-breadcrumbs';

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
    <ExplorerPanel
      title="Learning concepts"
      description={version.title}
      back={href}
      backLabel="Version details"
      breadcrumbs={curriculumBreadcrumbs({
        curriculumId,
        versionId,
        versionTitle: version.title,
        section: 'concepts',
      })}
      actions={
        <CurriculumCreateLink
          href={`${href}/concepts/new`}
          label="Create learning concept"
          operation="update"
          status={version.status}
        />
      }
    >
      {unitId && (
        <div className="vv-panel flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex min-w-0 items-center gap-2 text-sm text-muted">
            <Filter size={17} aria-hidden="true" className="shrink-0" />
            Showing concepts for the selected learning unit.
          </div>

          <Link href={`${href}/concepts`} className="vv-button-secondary">
            <X size={16} aria-hidden="true" />
            Show all concepts
          </Link>
        </div>
      )}

      <section aria-labelledby="concepts-heading" className="space-y-3">
        <div>
          <h2 id="concepts-heading" className="text-base font-semibold text-heading">
            {unitId ? 'Filtered concepts' : 'All learning concepts'}
          </h2>

          <p className="mt-1 text-sm text-muted">
            {result.pagination.total} {result.pagination.total === 1 ? 'concept' : 'concepts'}
          </p>
        </div>

        <ExplorerRows
          empty={result.items.length === 0}
          emptyTitle="No learning concepts found"
          emptyDescription="Learning concepts define the knowledge and skills students will explore."
        >
          {result.items.map((concept) => (
            <li key={concept.id}>
              <Link
                href={`${href}/concepts/${concept.id}`}
                className="group flex min-w-0 items-start gap-3 rounded-lg p-4 transition-colors hover:bg-canvas sm:items-center sm:p-5"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <BookOpen size={20} aria-hidden="true" />
                </span>

                <div className="min-w-0 flex-1">
                  <h3 className="wrap-anywhere text-sm font-semibold text-heading group-hover:text-primary">
                    {concept.title}
                  </h3>

                  <p className="mt-1 wrap-anywhere text-xs text-muted">{concept.code}</p>

                  <div className="mt-2 flex flex-wrap gap-2">
                    <span className="rounded-md bg-primary-soft px-2 py-1 text-xs font-medium text-primary">
                      {concept.type.replaceAll('_', ' ')}
                    </span>

                    <span className="rounded-md bg-surface-muted px-2 py-1 text-xs font-medium text-body">
                      {concept.difficulty.replaceAll('_', ' ')}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                    <span>{concept.objectiveCount} objectives</span>
                    <span>{concept.experienceCount} experiences</span>
                    <span>{concept.prerequisiteCount} prerequisites</span>
                  </div>
                </div>

                <ChevronRight
                  size={18}
                  aria-hidden="true"
                  className="mt-2 shrink-0 text-muted sm:mt-0"
                />
              </Link>
            </li>
          ))}
        </ExplorerRows>
      </section>

      <ExplorerPagination
        pagination={result.pagination}
        href={`${href}/concepts`}
        unitId={unitId}
      />
    </ExplorerPanel>
  );
}
