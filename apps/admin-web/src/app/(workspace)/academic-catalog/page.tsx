import { RESOURCE_CONFIGS } from '@/lib/academic-catalog/resource-config';

import Link from 'next/link';

import { notFound } from 'next/navigation';

import { Library, ArrowRight } from 'lucide-react';

import { AdminPageHeader } from '@/components/admin-page-header';

import {
  ACADEMIC_RESOURCES,
  canAccessAcademicCatalog,
  canManageCatalog,
} from '@/lib/auth/academic-catalog';

import { requireAdminSession } from '@/lib/server/session';

const IMPLEMENTED = new Set<string>(['education-systems', ...Object.keys(RESOURCE_CONFIGS)]);

export default async function AcademicCatalogPage() {
  const session = await requireAdminSession();

  const permissions = session.principal.permissions;

  if (!canAccessAcademicCatalog(permissions)) {
    notFound();
  }

  const resources = ACADEMIC_RESOURCES.filter((resource) =>
    (['read', 'create', 'update', 'delete'] as const).some((action) =>
      canManageCatalog(permissions, resource.slug, action),
    ),
  );

  return (
    <div className="vv-page min-w-0">
      <AdminPageHeader
        title="Academic catalog"
        description="Manage educational structures from preschool through postgraduate education."
        icon={<Library size={22} />}
        breadcrumbs={[{ label: 'Workspace', href: '/' }, { label: 'Academic catalog' }]}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {resources.map((resource) => {
          const implemented = IMPLEMENTED.has(resource.slug);

          const canRead = canManageCatalog(permissions, resource.slug, 'read');

          const canCreate = canManageCatalog(permissions, resource.slug, 'create');

          return (
            <section key={resource.slug} className="vv-panel vv-card flex min-w-0 flex-col gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <Library size={20} aria-hidden="true" />
              </span>

              <h2 className="vv-card-title">{resource.label}</h2>

              <p className="vv-description flex-1">{resource.description}</p>

              {!implemented ? (
                <p className="vv-help-text">Management UI coming soon</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {canRead && (
                    <Link
                      href={`/academic-catalog/${resource.slug}`}
                      className="vv-button-secondary"
                    >
                      Manage records
                      <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  )}

                  {canCreate && (
                    <Link
                      href={`/academic-catalog/${resource.slug}/new`}
                      className="vv-button-ghost"
                    >
                      Add record
                    </Link>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
