import { KeyRound } from 'lucide-react';

import { AdminAccessDenied } from '@/components/admin-access-denied';

import { CatalogSearch } from '@/components/catalog-search';

import { AuthorizationPermissionList } from '@/components/authorization-permission-list';

import { ADMIN_PERMISSION } from '@/lib/auth/permissions';

import {
  filterCatalog,
  normalizeCatalogSearch,
} from '@/lib/auth/authorization-catalog.utils';

import {
  catalogRequest,
  requireCatalogAccess,
} from '@/lib/server/authorization-catalog-access';

import { listPermissions } from '@/lib/server/authorization-catalog-client';

interface Props {
  readonly searchParams: Promise<{
    search?: string | string[];
  }>;
}

export default async function PermissionsPage({
  searchParams,
}: Props) {
  const session = await requireCatalogAccess(
    ADMIN_PERMISSION.PERMISSION_READ,
  );

  if (!session) {
    return <AdminAccessDenied />;
  }

  const catalog = await catalogRequest(() =>
    listPermissions(session.token),
  );

  if (!catalog) {
    return <AdminAccessDenied />;
  }

  const query = await searchParams;

  const search = normalizeCatalogSearch(
    query.search,
  );

  const permissions = filterCatalog(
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
            Permissions
          </h1>

          <p className="mt-2 text-sm text-muted">
            Browse registered platform permissions.
          </p>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-line bg-surface px-5 py-3">
          <KeyRound
            size={24}
            className="text-primary"
          />

          <div>
            <p className="text-xs text-muted">
              Matching permissions
            </p>

            <p className="text-xl font-bold text-heading">
              {permissions.length}
            </p>
          </div>
        </div>
      </header>

      <CatalogSearch
        action="/access-management/permissions"
        search={search}
        placeholder="Search permissions by name or code"
      />

      <AuthorizationPermissionList
        permissions={permissions}
      />
    </div>
  );
}
