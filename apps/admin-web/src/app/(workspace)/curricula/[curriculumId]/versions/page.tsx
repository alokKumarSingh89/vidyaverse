import Link from 'next/link';

import { notFound } from 'next/navigation';

import { Layers, ChevronRight } from 'lucide-react';

import { AccessDenied } from '@/components/access-denied';
import { CurriculumCreateLink } from '@/components/curriculum-create-link';
import { CurriculumVersionStatus } from '@/components/curriculum-version-status';
import { curriculumBreadcrumbs } from '@/components/curriculum-breadcrumbs';

import { ExplorerPanel, ExplorerPagination, ExplorerRows } from '@/components/curriculum-explorer';

import { explorerSession, explorerRequest, explorerPage } from '@/lib/server/curriculum-explorer';

import { listVersions } from '@/lib/server/curriculum-client';

export default async function CurriculumVersionsPage({
  params,
  searchParams,
}: {
  params: Promise<{
    curriculumId: string;
  }>;
  searchParams: Promise<{
    page?: string | string[];
  }>;
}) {
  const { curriculumId } = await params;

  const session = await explorerSession(curriculumId);

  if (!session) {
    return <AccessDenied />;
  }

  const query = await searchParams;

  const result = await explorerRequest(
    listVersions(session.token, curriculumId, explorerPage(query.page)),
  );

  if (!result) {
    return <AccessDenied />;
  }

  if (result.items.some((item) => item.curriculumId !== curriculumId)) {
    notFound();
  }

  const href = `/curricula/${curriculumId}/versions`;

  return (
    <ExplorerPanel
      title="Curriculum versions"
      description="Manage draft and published curriculum versions."
      back="/curricula"
      backLabel="All curricula"
      breadcrumbs={curriculumBreadcrumbs({ curriculumId })}
      actions={
        <CurriculumCreateLink
          href={`${href}/new`}
          label="Create draft version"
          operation="create"
        />
      }
    >
      <section aria-labelledby="versions-heading" className="space-y-3">
        <div>
          <h2 id="versions-heading" className="text-base font-semibold text-heading">
            All versions
          </h2>

          <p className="mt-1 text-sm text-muted">
            {result.pagination.total} {result.pagination.total === 1 ? 'version' : 'versions'}
          </p>
        </div>

        <ExplorerRows
          empty={result.items.length === 0}
          emptyTitle="No curriculum versions yet"
          emptyDescription="Create a draft version to begin organizing learning content."
        >
          {result.items.map((version) => (
            <li key={version.id}>
              <Link
                href={`${href}/${version.id}`}
                className="group flex min-w-0 items-start gap-3 rounded-lg p-4 transition-colors hover:bg-canvas sm:items-center sm:p-5"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <Layers size={20} aria-hidden="true" />
                </span>

                <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <h3 className="wrap-anywhere text-sm font-semibold text-heading group-hover:text-primary">
                      {version.title}
                    </h3>

                    <p className="mt-1 text-xs text-muted">
                      Version {version.version}
                      {' · '}
                      {version.defaultLocale}
                    </p>
                  </div>

                  <div className="shrink-0">
                    <CurriculumVersionStatus status={version.status} />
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

      <ExplorerPagination pagination={result.pagination} href={href} />
    </ExplorerPanel>
  );
}
