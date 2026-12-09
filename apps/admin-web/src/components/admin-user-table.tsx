import Link from 'next/link';

import { ArrowUpRight, CheckCircle2, Users } from 'lucide-react';

import type { AdminUserSummary } from '@/lib/auth/admin-user.types';

import { UserStatusBadge, UserRoleBadges } from './user-badges';

interface UserTableProps {
  readonly users: readonly AdminUserSummary[];
  readonly canReadDetails: boolean;
}

const dateFormatter = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeZone: 'UTC',
});

function getInitials(displayName: string): string {
  return (
    displayName
      .trim()
      .split(/\s+/u)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => Array.from(word)[0]?.toUpperCase() ?? '')
      .join('') || '?'
  );
}

function UserIdentity({ user }: { readonly user: AdminUserSummary }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-semibold text-primary"
      >
        {getInitials(user.displayName)}
      </span>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold wrap-anywhere text-heading">{user.displayName}</p>

        <div className="mt-1 flex min-w-0 items-start gap-1.5 text-xs text-muted">
          <span className="min-w-0 wrap-anywhere">{user.email ?? 'No email'}</span>

          {user.email && user.emailVerifiedAt && (
            <CheckCircle2
              size={14}
              className="mt-0.5 shrink-0 text-success"
              aria-label="Email verified"
            />
          )}
        </div>
      </div>
    </div>
  );
}

function UserDetailsLink({
  user,
  allowed,
}: {
  readonly user: AdminUserSummary;
  readonly allowed: boolean;
}) {
  if (!allowed) {
    return <span className="text-xs text-muted">Restricted</span>;
  }

  return (
    <Link
      href={'/users/' + user.id}
      prefetch={false}
      aria-label={'View ' + user.displayName}
      className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary hover:underline lg:min-h-9"
    >
      View
      <ArrowUpRight size={14} aria-hidden="true" />
    </Link>
  );
}

export function AdminUserTable({ users, canReadDetails }: UserTableProps) {
  if (users.length === 0) {
    return (
      <div className="px-4 py-10 text-center">
        <span className="mx-auto mb-3 flex size-12 items-center justify-center rounded-xl bg-surface-muted text-muted">
          <Users size={22} aria-hidden="true" />
        </span>

        <h2 className="text-sm font-semibold text-heading">No users found</h2>

        <p className="mt-2 text-sm text-muted">Try changing your search or filters.</p>

        <Link href="/users" className="vv-button-secondary mt-4">
          Reset search
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="hidden min-w-0 overflow-x-auto xl:block">
        <table className="w-full table-fixed text-left text-sm">
          <caption className="sr-only">Registered user accounts</caption>

          <thead className="border-b border-line bg-surface-muted text-xs font-medium text-muted">
            <tr>
              <th scope="col" className="w-[32%] px-4 py-3">
                User
              </th>
              <th scope="col" className="w-[24%] px-3 py-3">
                Roles
              </th>
              <th scope="col" className="w-[19%] px-3 py-3">
                Status
              </th>
              <th scope="col" className="w-[15%] px-3 py-3">
                Joined
              </th>
              <th scope="col" className="w-[10%] px-3 py-3">
                Action
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-line">
            {users.map((user) => (
              <tr key={user.id} className="align-middle hover:bg-canvas">
                <td className="px-4 py-3">
                  <UserIdentity user={user} />
                </td>

                <td className="px-3 py-3 wrap-anywhere">
                  <UserRoleBadges roles={user.roles} />
                </td>

                <td className="px-3 py-3">
                  <div className="[&_span]:whitespace-normal">
                    <UserStatusBadge status={user.status} />
                  </div>
                </td>

                <td className="px-3 py-3 text-xs text-muted">
                  <time dateTime={user.createdAt}>
                    {dateFormatter.format(new Date(user.createdAt))}
                  </time>
                </td>

                <td className="px-3 py-3">
                  <UserDetailsLink user={user} allowed={canReadDetails} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul
        aria-label="Registered user accounts"
        className="grid min-w-0 gap-3 p-3 sm:grid-cols-2 xl:hidden"
      >
        {users.map((user) => (
          <li key={user.id} className="min-w-0 rounded-lg border border-line bg-surface p-3">
            <UserIdentity user={user} />

            <dl className="mt-4 space-y-3">
              <div>
                <dt className="mb-1 text-xs text-muted">Roles</dt>

                <dd className="min-w-0 wrap-anywhere">
                  <UserRoleBadges roles={user.roles} />
                </dd>
              </div>

              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <dt className="mb-1 text-xs text-muted">Status</dt>

                  <dd className="[&_span]:whitespace-normal">
                    <UserStatusBadge status={user.status} />
                  </dd>
                </div>

                <div>
                  <dt className="mb-1 text-xs text-muted">Joined</dt>

                  <dd className="text-xs text-heading">
                    <time dateTime={user.createdAt}>
                      {dateFormatter.format(new Date(user.createdAt))}
                    </time>
                  </dd>
                </div>
              </div>
            </dl>

            <div className="mt-3 flex items-center justify-end border-t border-line pt-1">
              <UserDetailsLink user={user} allowed={canReadDetails} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
