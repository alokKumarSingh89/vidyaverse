import { ShieldCheck } from 'lucide-react';

import { AdminAccessDenied } from '@/components/admin-access-denied';

import { CatalogSearch } from '@/components/catalog-search';

import { AuthorizationRoleList } from '@/components/authorization-role-list';

import { ADMIN_PERMISSION } from '@/lib/auth/permissions';

import {
  filterCatalog,
  normalizeCatalogSearch,
} from '@/lib/auth/authorization-catalog.utils';

import {
  catalogRequest,
  requireCatalogAccess,
} from '@/lib/server/authorization-catalog-access';

import { listRoles } from '@/lib/server/authorization-catalog-client';

interface Props {
  readonly searchParams: Promise<{
    search?: string | string[];
  }>;
}

export default async function RolesPage({
  searchParams,
}: Props) {
  const session = await requireCatalogAccess(
    ADMIN_PERMISSION.ROLE_READ,
  );

  if (!session) {
    return <AdminAccessDenied />;
  }

  const catalog = await catalogRequest(() =>
    listRoles(session.token),
  );

  if (!catalog) {
    return <AdminAccessDenied />;
  }

  const query = await searchParams;

  const search = normalizeCatalogSearch(
    query.search,
  );

  const roles = filterCatalog(
    catalog.items,
    search,
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-semibold tracking-wider text-primary uppercase">
            Identity and access management
          </p>

          <h1 className="text-3xl font-bold tracking-tight text-heading">
            Roles
          </h1>

          <p className="mt-2 text-sm text-muted">
            Inspect platform roles and assigned permissions.
          </p>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-line bg-surface px-5 py-3">
          <ShieldCheck
            size={24}
            className="text-primary"
          />

          <div>
            <p className="text-xs text-muted">
              Matching roles
            </p>

            <p className="text-xl font-bold text-heading">
              {roles.length}
            </p>
          </div>
        </div>
      </header>

      <CatalogSearch
        action="/access-management/roles"
        search={search}
        placeholder="Search roles by name or code"
      />

      <AuthorizationRoleList roles={roles} />
    </div>
  );
}
