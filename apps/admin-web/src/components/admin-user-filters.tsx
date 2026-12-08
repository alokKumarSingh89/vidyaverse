import Link from 'next/link';

import { Search } from 'lucide-react';

import { USER_STATUSES, USER_ROLES, type AdminUserQuery } from '@/lib/auth/admin-user.types';

export function AdminUserFilters({ query }: { query: AdminUserQuery }) {
  return (
    <form action="/users" method="GET" className="grid gap-4 lg:grid-cols-[2fr_1fr_1fr_auto]">
      <label className="space-y-2">
        <span className="text-xs font-semibold text-muted">Search users</span>

        <div className="relative">
          <Search size={17} className="absolute top-3.5 left-3 text-muted" />

          <input
            name="search"
            type="search"
            defaultValue={query.search ?? ''}
            maxLength={100}
            placeholder="Name or email address"
            className="admin-input w-full pl-10"
          />
        </div>
      </label>

      <label className="space-y-2">
        <span className="text-xs font-semibold text-muted">Account status</span>

        <select name="status" defaultValue={query.status ?? ''} className="admin-input w-full">
          <option value="">All statuses</option>

          {USER_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status.replaceAll('_', ' ')}
            </option>
          ))}
        </select>
      </label>

      <label className="space-y-2">
        <span className="text-xs font-semibold text-muted">Assigned role</span>

        <select name="role" defaultValue={query.role ?? ''} className="admin-input w-full">
          <option value="">All roles</option>

          {USER_ROLES.map((role) => (
            <option key={role} value={role}>
              {role.replaceAll('_', ' ')}
            </option>
          ))}
        </select>
      </label>

      <div className="flex items-end gap-2">
        <button type="submit" className="admin-button">
          Apply
        </button>

        <Link href="/users" className="admin-secondary-button">
          Reset
        </Link>
      </div>
    </form>
  );
}
