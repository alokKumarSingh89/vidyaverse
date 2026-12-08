import { CurriculumCreateLink } from '@/components/curriculum-create-link';

import Link from 'next/link';

import { notFound } from 'next/navigation';

import { Layers, ChevronRight } from 'lucide-react';

import { AccessDenied } from '@/components/access-denied';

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

  console.info('[CurriculumVersions] Route entered', {
    curriculumId,
  });

  const session = await explorerSession(curriculumId);

  console.info('[CurriculumVersions] Session checked', {
    authenticated: Boolean(session),
  });

  if (!session) {
    return <AccessDenied />;
  }

  const query = await searchParams;

  const result = await explorerRequest(
    listVersions(session.token, curriculumId, explorerPage(query.page)),
  );

  console.info('[CurriculumVersions] API result', {
    received: Boolean(result),
    items: result?.items.map((item) => ({
      id: item.id,
      curriculumId: item.curriculumId,
    })),
  });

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
      description="Explore draft and published curriculum versions."
      back="/curricula"
    >
      <CurriculumCreateLink
        href={`/curricula/${curriculumId}/versions/new`}
        label="Create draft version"
        operation="create"
      />

      <ExplorerRows empty={result.items.length === 0}>
        {result.items.map((version) => (
          <li key={version.id}>
            <Link
              href={`${href}/${version.id}`}
              className="flex items-center gap-4 rounded-xl px-3 py-5 hover:bg-canvas"
            >
              <span className="rounded-xl bg-primary-soft p-3 text-primary">
                <Layers size={22} />
              </span>

              <div className="min-w-0 flex-1">
                <h2 className="font-semibold text-heading">{version.title}</h2>

                <p className="mt-1 text-sm text-muted">
                  Version {version.version}
                  {' · '}
                  {version.defaultLocale}
                </p>
              </div>

              <span className="rounded-full bg-surface-muted px-3 py-1 text-xs font-medium text-muted">
                {version.status.replaceAll('_', ' ')}
              </span>

              <ChevronRight size={18} className="text-muted" />
            </Link>
          </li>
        ))}
      </ExplorerRows>

      <ExplorerPagination pagination={result.pagination} href={href} />
    </ExplorerPanel>
  );
}
