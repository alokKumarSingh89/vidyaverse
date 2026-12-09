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

interface UsersPageProps {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function UsersPage({ searchParams }: UsersPageProps) {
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
    <div className="min-w-0 space-y-5 sm:space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="mb-2 text-xs font-medium text-muted">Access management / Users</p>

          <h1 className="text-xl font-semibold tracking-tight text-heading sm:text-2xl">Users</h1>

          <p className="mt-2 text-sm leading-relaxed text-muted">
            Manage registered accounts and review their access privileges.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2.5">
          <span className="flex size-9 items-center justify-center rounded-lg bg-primary-soft text-primary">
            <Users size={18} aria-hidden="true" />
          </span>

          <div>
            <p className="text-xs text-muted">Matching users</p>

            <p className="mt-0.5 text-lg font-semibold tabular-nums text-heading">
              {page.pagination.total.toLocaleString('en-IN')}
            </p>
          </div>
        </div>
      </header>

      <section aria-labelledby="user-list-heading" className="admin-panel min-w-0 overflow-hidden">
        <header className="border-b border-line p-4">
          <h2 id="user-list-heading" className="mb-4 text-base font-semibold text-heading">
            User directory
          </h2>

          <AdminUserFilters key={JSON.stringify(query)} query={query} />
        </header>

        <AdminUserTable users={page.items} canReadDetails={canReadDetails} />

        <AdminUserPagination query={query} page={page} />
      </section>
    </div>
  );
}
