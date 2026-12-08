import { CurriculumCreateLink } from '@/components/curriculum-create-link';

import Link from 'next/link';

import { notFound } from 'next/navigation';

import { FolderTree } from 'lucide-react';

import { AccessDenied } from '@/components/access-denied';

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
    <ExplorerPanel title="Learning units" description={version.title} back={href}>
        <CurriculumCreateLink
          href={`/curricula/${curriculumId}/versions/${versionId}/units/new`}
          label="Create learning unit"
          operation="update"
          status={version.status}
        />

      <ExplorerRows empty={result.items.length === 0}>
        {result.items.map((unit) => (
          <li key={unit.id} className="flex flex-wrap items-start gap-4 py-5">
            <span className="rounded-xl bg-primary-soft p-3 text-primary">
              <FolderTree size={22} />
            </span>

            <div className="min-w-0 flex-1">
              <h2 className="font-semibold text-heading">{unit.title}</h2>

              <p className="mt-1 text-sm text-muted">
                {unit.code} · {unit.type}
              </p>

              <p className="mt-2 text-xs text-muted">
                {unit.parentUnitId
                  ? `Parent: ${titles.get(unit.parentUnitId) ?? 'Unit on another page'}`
                  : 'Root unit'}
              </p>

              <p className="mt-2 text-sm text-muted">
                {unit.childCount} child units
                {' · '}
                {unit.conceptCount} concepts
              </p>
            </div>

            <Link
              href={`${href}/concepts?unitId=${encodeURIComponent(unit.id)}`}
              className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-primary hover:bg-canvas"
            >
              Explore concepts
            </Link>
          </li>
        ))}
      </ExplorerRows>

      <ExplorerPagination pagination={result.pagination} href={`${href}/units`} />
    </ExplorerPanel>
  );
}
