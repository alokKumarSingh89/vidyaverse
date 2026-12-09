import { ShieldCheck } from 'lucide-react';

import { AdminAccessDenied } from '@/components/admin-access-denied';

import { CatalogSearch } from '@/components/catalog-search';

import { AuthorizationRoleList } from '@/components/authorization-role-list';

import { ADMIN_PERMISSION } from '@/lib/auth/permissions';

import { filterCatalog, normalizeCatalogSearch } from '@/lib/auth/authorization-catalog.utils';

import { catalogRequest, requireCatalogAccess } from '@/lib/server/authorization-catalog-access';

import { listRoles } from '@/lib/server/authorization-catalog-client';

interface Props {
  readonly searchParams: Promise<{
    search?: string | string[];
  }>;
}

export default async function RolesPage({ searchParams }: Props) {
  const session = await requireCatalogAccess(ADMIN_PERMISSION.ROLE_READ);

  if (!session) {
    return <AdminAccessDenied />;
  }

  const catalog = await catalogRequest(() => listRoles(session.token));

  if (!catalog) {
    return <AdminAccessDenied />;
  }

  const query = await searchParams;

  const search = normalizeCatalogSearch(query.search);

  const roles = filterCatalog(catalog.items, search);

  return (
    <div className="min-w-0 space-y-5 sm:space-y-6">
      <header className="flex min-w-0 flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="mb-2 text-xs font-medium text-muted">Access management / Roles</p>

          <h1 className="text-xl font-semibold tracking-tight text-heading sm:text-2xl">Roles</h1>

          <p className="mt-2 text-sm leading-relaxed text-muted">
            Review platform roles and their assigned permissions.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2.5">
          <span
            aria-hidden="true"
            className="flex size-9 items-center justify-center rounded-lg bg-primary-soft text-primary"
          >
            <ShieldCheck size={18} />
          </span>

          <div>
            <p className="text-xs text-muted">Platform roles</p>

            <p className="mt-0.5 text-lg font-semibold text-heading tabular-nums">
              {catalog.items.length}
            </p>
          </div>
        </div>
      </header>

      <section aria-labelledby="role-directory-heading" className="admin-panel min-w-0 p-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 id="role-directory-heading" className="text-base font-semibold text-heading">
            Role directory
          </h2>

          <span className="text-xs text-muted tabular-nums">{roles.length} matching roles</span>
        </div>

        <CatalogSearch
          action="/access-management/roles"
          search={search}
          placeholder="Search roles by name or code"
          embedded
        />
      </section>

      <AuthorizationRoleList roles={roles} />
    </div>
  );
}
