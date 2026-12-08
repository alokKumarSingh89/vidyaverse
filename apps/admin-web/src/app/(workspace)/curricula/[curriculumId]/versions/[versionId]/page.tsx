import Link from 'next/link';

import { FolderTree, BookOpen, ChevronRight } from 'lucide-react';

import { AccessDenied } from '@/components/access-denied';

import { ExplorerPanel, ExplorerStat } from '@/components/curriculum-explorer';

import { explorerSession, ownedVersion } from '@/lib/server/curriculum-explorer';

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

  const sections = [
    {
      title: 'Learning units',
      description: 'Explore chapters, modules and nested units.',
      href: `${href}/units`,
      icon: FolderTree,
    },
    {
      title: 'Learning concepts',
      description: 'Explore concepts, objectives and experience references.',
      href: `${href}/concepts`,
      icon: BookOpen,
    },
  ];

  return (
    <ExplorerPanel
      title={version.title}
      description={version.curriculum.name}
      back={`/curricula/${curriculumId}/versions`}
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <ExplorerStat label="Version" value={version.version} />

        <ExplorerStat label="Learning units" value={version.unitCount} />

        <ExplorerStat label="Status" value={version.status.replaceAll('_', ' ')} />

        <ExplorerStat label="Default locale" value={version.defaultLocale} />
      </div>

      <div className="rounded-xl border border-line p-5">
        <h2 className="font-semibold text-heading">About this version</h2>

        <p className="mt-3 text-sm leading-relaxed text-muted">
          {version.description ?? 'No description provided.'}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {sections.map((section) => {
          const Icon = section.icon;

          return (
            <Link
              key={section.href}
              href={section.href}
              className="flex items-center gap-4 rounded-xl border border-line p-5 hover:bg-canvas"
            >
              <span className="rounded-xl bg-primary-soft p-3 text-primary">
                <Icon size={24} />
              </span>

              <div className="flex-1">
                <h2 className="font-semibold text-heading">{section.title}</h2>

                <p className="mt-1 text-sm text-muted">{section.description}</p>
              </div>

              <ChevronRight size={18} className="text-muted" />
            </Link>
          );
        })}
      </div>
    </ExplorerPanel>
  );
}
