import { Users } from 'lucide-react';

import { AccessDenied } from '@/components/access-denied';
import { AdminUserFilters } from '@/components/admin-user-filters';
import { AdminUserTable } from '@/components/admin-user-table';
import { AdminUserPagination } from '@/components/admin-user-pagination';

import { ADMIN_PERMISSION, hasPermission } from '@/lib/auth/permissions';

import { parseAdminUserQuery } from '@/lib/auth/admin-user.validation';

import { listAdminUsers } from '@/lib/server/admin-user-client';

import { requireAdminSession } from '@/lib/server/session';
import { ServiceError } from '@/lib/server/service-client';

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { token, principal } = await requireAdminSession();

  if (!hasPermission(principal.permissions, ADMIN_PERMISSION.USER_LIST)) {
    return <AccessDenied />;
  }

  const query = parseAdminUserQuery(await searchParams);

  const page = await listAdminUsers(token, query).catch((error: unknown) => {
    if (error instanceof ServiceError && error.status === 403) {
      return null;
    }

    throw error;
  });

  if (!page) return <AccessDenied />;

  const canReadDetails = hasPermission(principal.permissions, ADMIN_PERMISSION.USER_READ);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-semibold tracking-wider text-primary uppercase">
            Identity and access management
          </p>

          <h1 className="text-3xl font-bold tracking-tight text-heading">User management</h1>

          <p className="mt-2 text-sm text-muted">
            Browse registered accounts and review their access privileges.
          </p>
        </div>

        <div className="flex items-center gap-3 rounded-xl border border-line bg-surface px-5 py-3">
          <Users size={22} className="text-primary" />

          <div>
            <p className="text-xs text-muted">Matching users</p>

            <p className="text-xl font-bold text-heading">{page.pagination.total}</p>
          </div>
        </div>
      </header>

      <section className="admin-panel p-5 sm:p-6">
        <AdminUserFilters query={query} />
      </section>

      <section className="overflow-hidden rounded-2xl border border-line bg-surface">
        <AdminUserTable users={page.items} canReadDetails={canReadDetails} />

        <AdminUserPagination query={query} page={page} />
      </section>
    </div>
  );
}
