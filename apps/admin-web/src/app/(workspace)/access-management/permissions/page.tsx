import { AdminAccessDenied } from '@/components/admin-access-denied';

import { AdminPermissionsCatalog } from '@/components/admin-permissions-catalog';

import { ADMIN_PERMISSION } from '@/lib/auth/permissions';

import { normalizeCatalogSearch } from '@/lib/auth/authorization-catalog.utils';

import { catalogRequest, requireCatalogAccess } from '@/lib/server/authorization-catalog-access';

import { listPermissions } from '@/lib/server/authorization-catalog-client';

interface Props {
  readonly searchParams: Promise<{
    search?: string | string[];
  }>;
}

export default async function PermissionsPage({ searchParams }: Props) {
  const session = await requireCatalogAccess(ADMIN_PERMISSION.PERMISSION_READ);

  if (!session) {
    return <AdminAccessDenied />;
  }

  const catalog = await catalogRequest(() => listPermissions(session.token));

  if (!catalog) {
    return <AdminAccessDenied />;
  }

  const query = await searchParams;

  const search = normalizeCatalogSearch(query.search);

  return <AdminPermissionsCatalog permissions={catalog.items} search={search} />;
}
