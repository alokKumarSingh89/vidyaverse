import Link from 'next/link';

import { notFound } from 'next/navigation';

import { FolderTree, ChevronRight } from 'lucide-react';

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

import { listUnits } from '@/lib/server/curriculum-client';

export default async function CurriculumUnitsPage({
  params,
  searchParams,
}: {
  params: Promise<{
    curriculumId: string;
    versionId: string;
  }>;
  searchParams: Promise<{
    page?: string | string[];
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

  const result = await explorerRequest(
    listUnits(session.token, versionId, explorerPage(query.page)),
  );

  if (!result) {
    return <AccessDenied />;
  }

  if (result.items.some((item) => item.curriculumVersionId !== versionId)) {
    notFound();
  }

  const titles = new Map(result.items.map((item) => [item.id, item.title]));

  const href = `/curricula/${curriculumId}/versions/${versionId}`;

  return (
    <ExplorerPanel
      title="Learning units"
      description={version.title}
      back={href}
      backLabel="Version details"
      breadcrumbs={curriculumBreadcrumbs({
        curriculumId,
        versionId,
        versionTitle: version.title,
        section: 'units',
      })}
      actions={
        <CurriculumCreateLink
          href={`${href}/units/new`}
          label="Create learning unit"
          operation="update"
          status={version.status}
        />
      }
    >
      <section aria-labelledby="units-heading" className="space-y-3">
        <div>
          <h2 id="units-heading" className="text-base font-semibold text-heading">
            All learning units
          </h2>

          <p className="mt-1 text-sm text-muted">
            {result.pagination.total} {result.pagination.total === 1 ? 'unit' : 'units'}
          </p>
        </div>

        <ExplorerRows
          empty={result.items.length === 0}
          emptyTitle="No learning units yet"
          emptyDescription="Learning units organize a curriculum into chapters, modules and related topics."
        >
          {result.items.map((unit) => (
            <li
              key={unit.id}
              className="flex min-w-0 flex-col gap-4 p-4 lg:flex-row lg:items-center lg:p-5"
            >
              <div className="flex min-w-0 flex-1 items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <FolderTree size={20} aria-hidden="true" />
                </span>

                <div className="min-w-0 flex-1">
                  <h3 className="wrap-anywhere text-sm font-semibold text-heading">{unit.title}</h3>

                  <p className="mt-1 wrap-anywhere text-xs text-muted">
                    {unit.code}
                    {' · '}
                    {unit.type.replaceAll('_', ' ')}
                  </p>

                  <p className="mt-2 wrap-anywhere text-xs text-muted">
                    {unit.parentUnitId
                      ? `Parent: ${titles.get(unit.parentUnitId) ?? 'Unit on another page'}`
                      : 'Root unit'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-lg bg-canvas p-3 lg:min-w-44">
                <div className="min-w-0">
                  <p className="text-xs text-muted">Child units</p>
                  <p className="mt-1 text-sm font-semibold text-heading">{unit.childCount}</p>
                </div>

                <div className="min-w-0">
                  <p className="text-xs text-muted">Concepts</p>
                  <p className="mt-1 text-sm font-semibold text-heading">{unit.conceptCount}</p>
                </div>
              </div>

              <Link
                href={`${href}/concepts?unitId=${encodeURIComponent(unit.id)}`}
                className="vv-button-secondary self-start lg:shrink-0 lg:self-auto"
              >
                Explore concepts
                <ChevronRight size={16} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ExplorerRows>
      </section>

      <ExplorerPagination pagination={result.pagination} href={`${href}/units`} />
    </ExplorerPanel>
  );
}
