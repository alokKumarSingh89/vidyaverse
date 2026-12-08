import Link from 'next/link';

import { ArrowUpRight, CheckCircle2, Users } from 'lucide-react';

import type { AdminUserSummary } from '@/lib/auth/admin-user.types';

import { UserStatusBadge, UserRoleBadges } from './user-badges';

export function AdminUserTable({
  users,
  canReadDetails,
}: {
  users: readonly AdminUserSummary[];
  canReadDetails: boolean;
}) {
  if (users.length === 0) {
    return (
      <div className="py-16 text-center">
        <Users className="mx-auto mb-4 text-muted" size={36} />

        <h2 className="font-semibold text-heading">No users found</h2>

        <p className="mt-2 text-sm text-muted">Try changing your search or filters.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[780px] text-left text-sm">
        <thead className="border-b border-line bg-surface-muted text-xs text-muted uppercase">
          <tr>
            <th scope="col" className="px-5 py-4">
              User
            </th>
            <th scope="col" className="px-5 py-4">
              Roles
            </th>
            <th scope="col" className="px-5 py-4">
              Status
            </th>
            <th scope="col" className="px-5 py-4">
              Joined
            </th>
            <th scope="col" className="px-5 py-4">
              Action
            </th>
          </tr>
        </thead>

        <tbody className="divide-y divide-line">
          {users.map((user) => (
            <tr key={user.id} className="hover:bg-surface-muted">
              <td className="px-5 py-4">
                <div className="flex items-center gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-soft font-semibold text-primary">
                    {Array.from(user.displayName)[0]?.toUpperCase() ?? '?'}
                  </div>

                  <div className="min-w-0">
                    <p className="font-semibold text-heading">{user.displayName}</p>

                    <div className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                      {user.email ?? 'No email'}

                      {user.emailVerifiedAt && (
                        <CheckCircle2
                          size={14}
                          className="text-emerald-600"
                          aria-label="Email verified"
                        />
                      )}
                    </div>
                  </div>
                </div>
              </td>

              <td className="px-5 py-4">
                <UserRoleBadges roles={user.roles} />
              </td>

              <td className="px-5 py-4">
                <UserStatusBadge status={user.status} />
              </td>

              <td className="px-5 py-4 text-muted">
                {new Intl.DateTimeFormat('en-IN', {
                  dateStyle: 'medium',
                  timeZone: 'UTC',
                }).format(new Date(user.createdAt))}
              </td>

              <td className="px-5 py-4">
                {canReadDetails ? (
                  <Link
                    href={`/users/${user.id}`}
                    prefetch={false}
                    aria-label={`View ${user.displayName}`}
                    className="inline-flex items-center gap-1.5 font-medium text-primary"
                  >
                    View
                    <ArrowUpRight size={15} />
                  </Link>
                ) : (
                  <span className="text-xs text-muted">Restricted</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
