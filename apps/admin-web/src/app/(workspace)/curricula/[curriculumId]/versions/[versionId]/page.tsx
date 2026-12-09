import Link from 'next/link';

import type { ReactNode } from 'react';

import { FolderTree, BookOpen, ChevronRight, LockKeyhole } from 'lucide-react';

import { AccessDenied } from '@/components/access-denied';
import { curriculumBreadcrumbs } from '@/components/curriculum-breadcrumbs';
import { CurriculumVersionStatus } from '@/components/curriculum-version-status';

import { ExplorerPanel, ExplorerStat } from '@/components/curriculum-explorer';

import { explorerSession, ownedVersion } from '@/lib/server/curriculum-explorer';

function ContentLink({
  href,
  title,
  description,
  icon,
}: {
  readonly href: string;
  readonly title: string;
  readonly description: string;
  readonly icon: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="vv-panel vv-interactive group flex min-w-0 items-center gap-3 p-4 transition-colors hover:border-primary sm:p-5"
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
        {icon}
      </span>

      <div className="min-w-0 flex-1">
        <h3 className="text-sm font-semibold text-heading group-hover:text-primary">{title}</h3>

        <p className="mt-1 text-sm text-muted">{description}</p>
      </div>

      <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-muted" />
    </Link>
  );
}

export default async function CurriculumVersionPage({
  params,
}: {
  params: Promise<{
    curriculumId: string;
    versionId: string;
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

  const href = `/curricula/${curriculumId}/versions/${versionId}`;

  return (
    <ExplorerPanel
      title={version.title}
      description={version.curriculum.name}
      back={`/curricula/${curriculumId}/versions`}
      backLabel="All versions"
      breadcrumbs={curriculumBreadcrumbs({
        curriculumId,
        versionId,
        versionTitle: version.title,
      })}
    >
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <ExplorerStat label="Version" value={version.version} />

        <ExplorerStat label="Learning units" value={version.unitCount} />

        <ExplorerStat label="Status" value={<CurriculumVersionStatus status={version.status} />} />

        <ExplorerStat label="Default locale" value={version.defaultLocale} />
      </div>

      {version.status !== 'DRAFT' && (
        <div className="vv-panel flex items-start gap-3 p-4">
          <LockKeyhole size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-muted" />

          <div>
            <p className="text-sm font-medium text-heading">Read-only version</p>

            <p className="mt-1 text-sm text-muted">
              Learning content can only be created in draft versions.
            </p>
          </div>
        </div>
      )}

      <section className="vv-card">
        <h2 className="text-base font-semibold text-heading">About this version</h2>

        <p className="mt-3 wrap-anywhere whitespace-pre-wrap text-sm leading-relaxed text-body">
          {version.description ?? 'No description provided.'}
        </p>
      </section>

      <section aria-labelledby="learning-content-heading" className="space-y-3">
        <div>
          <h2 id="learning-content-heading" className="text-base font-semibold text-heading">
            Learning content
          </h2>

          <p className="mt-1 text-sm text-muted">Explore the academic structure of this version.</p>
        </div>

        <div className="grid gap-3 lg:grid-cols-2">
          <ContentLink
            href={`${href}/units`}
            title="Learning units"
            description="Explore chapters, modules and nested units."
            icon={<FolderTree size={22} aria-hidden="true" />}
          />

          <ContentLink
            href={`${href}/concepts`}
            title="Learning concepts"
            description="Explore concepts, objectives and experience references."
            icon={<BookOpen size={22} aria-hidden="true" />}
          />
        </div>
      </section>
    </ExplorerPanel>
  );
}
