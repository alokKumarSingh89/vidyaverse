import type { AdminBreadcrumb } from './admin-breadcrumbs';

interface CurriculumBreadcrumbContext {
  readonly curriculumId?: string;
  readonly versionId?: string;
  readonly versionTitle?: string;
  readonly conceptId?: string;
  readonly conceptTitle?: string;
  readonly section?: 'units' | 'concepts';
  readonly current?: string;
}

export function curriculumBreadcrumbs({
  curriculumId,
  versionId,
  versionTitle,
  conceptId,
  conceptTitle,
  section,
  current,
}: CurriculumBreadcrumbContext = {}): readonly AdminBreadcrumb[] {
  const items: AdminBreadcrumb[] = [
    { label: 'Workspace', href: '/' },
    { label: 'Curriculum', href: '/curricula' },
  ];

  if (curriculumId) {
    const versions = `/curricula/${curriculumId}/versions`;

    items.push({
      label: 'Versions',
      href: versions,
    });

    if (versionId) {
      const version = `${versions}/${versionId}`;

      items.push({
        label: versionTitle || 'Version details',
        href: version,
      });

      if (section) {
        items.push({
          label: section === 'units' ? 'Learning units' : 'Learning concepts',
          href: `${version}/${section}`,
        });
      }

      if (conceptId) {
        items.push({
          label: conceptTitle || 'Concept details',
          href: `${version}/concepts/${conceptId}`,
        });
      }
    }
  }

  if (current) {
    items.push({ label: current });
  }

  return items;
}
