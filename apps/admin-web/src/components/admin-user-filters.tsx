import Link from 'next/link';
import { Search, X } from 'lucide-react';

import { USER_ROLES, USER_STATUSES, type AdminUserQuery } from '@/lib/auth/admin-user.types';

function formatLabel(value: string): string {
  return value
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function AdminUserFilters({ query }: { readonly query: AdminUserQuery }) {
  const hasFilters = Boolean(query.search || query.status || query.role);

  return (
    <form action="/users" method="get" aria-label="Filter users" className="min-w-0 space-y-3">
      <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(180px,320px)_minmax(140px,1fr)_minmax(140px,1fr)_auto] xl:items-end">
        <div className="min-w-0 sm:col-span-2 xl:col-span-1">
          <label htmlFor="user-search" className="mb-1.5 block text-xs font-medium text-heading">
            Search users
          </label>

          <div className="relative">
            <Search
              size={17}
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
            />

            <input
              id="user-search"
              name="search"
              type="search"
              defaultValue={query.search ?? ''}
              maxLength={100}
              minLength={2}
              placeholder="Name or email"
              className="vv-input min-w-0 pl-9"
            />
          </div>
        </div>

        <div className="min-w-0">
          <label htmlFor="user-status" className="mb-1.5 block text-xs font-medium text-heading">
            Account status
          </label>

          <select
            id="user-status"
            name="status"
            defaultValue={query.status ?? ''}
            className="vv-select"
          >
            <option value="">All statuses</option>

            {USER_STATUSES.map((status) => (
              <option key={status} value={status}>
                {formatLabel(status)}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0">
          <label htmlFor="user-role" className="mb-1.5 block text-xs font-medium text-heading">
            Role
          </label>

          <select id="user-role" name="role" defaultValue={query.role ?? ''} className="vv-select">
            <option value="">All roles</option>

            {USER_ROLES.map((role) => (
              <option key={role} value={role}>
                {formatLabel(role)}
              </option>
            ))}
          </select>
        </div>

        <button type="submit" className="vv-button w-full sm:w-auto">
          <Search size={16} aria-hidden="true" />
          Apply filters
        </button>
      </div>

      {hasFilters && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-muted">Filters applied</span>

          <Link
            href="/users"
            className="inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-primary"
          >
            <X size={14} aria-hidden="true" />
            Clear filters
          </Link>
        </div>
      )}
    </form>
  );
}
