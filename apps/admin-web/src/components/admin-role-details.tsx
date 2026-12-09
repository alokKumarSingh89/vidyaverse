import Link from 'next/link';
import type { ReactNode } from 'react';

import { ArrowLeft, ChevronRight, ShieldCheck, LockKeyhole, KeyRound } from 'lucide-react';

import type { RoleCatalogItem } from '@/lib/auth/authorization-catalog.types';

import { AuthorizationPermissionList } from './authorization-permission-list';

interface Props {
  readonly role: RoleCatalogItem;
  readonly editAction?: ReactNode;
}

export function AdminRoleDetails({ role, editAction }: Props) {
  const protectedRole = role.code === 'SUPER_ADMIN';
  const permissionCount = role.permissions.length;

  return (
    <div className="min-w-0 space-y-5 sm:space-y-6">
      <nav
        aria-label="Breadcrumb"
        className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-muted"
      >
        <span>Access management</span>

        <ChevronRight size={14} aria-hidden="true" />

        <Link href="/access-management/roles" className="hover:text-primary">
          Roles
        </Link>

        <ChevronRight size={14} aria-hidden="true" />

        <span aria-current="page" className="font-medium wrap-anywhere text-heading">
          {role.name}
        </span>
      </nav>

      <header className="flex min-w-0 flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-heading sm:text-2xl">
            Role details
          </h1>

          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            Review role configuration and authorization access.
          </p>
        </div>

        <Link href="/access-management/roles" className="vv-button-secondary">
          <ArrowLeft size={16} aria-hidden="true" />
          All roles
        </Link>
      </header>

      <section aria-label="Role profile" className="admin-panel min-w-0 overflow-hidden">
        <div className="p-4 sm:p-5">
          <div className="flex min-w-0 items-start gap-3">
            <span
              aria-hidden="true"
              className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary"
            >
              <ShieldCheck size={23} />
            </span>

            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-semibold tracking-tight wrap-anywhere text-heading sm:text-xl">
                {role.name}
              </h2>

              <p className="mt-1 text-xs font-medium wrap-anywhere text-muted">{role.code}</p>

              {protectedRole && (
                <span className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-primary-soft px-2 py-1 text-xs font-medium text-primary">
                  <LockKeyhole size={12} aria-hidden="true" />
                  Protected role
                </span>
              )}
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed wrap-anywhere text-body">
            {role.description?.trim() || 'No description available.'}
          </p>

          <div className="mt-4 flex min-w-0 flex-col gap-4 border-t border-line pt-4 xl:flex-row xl:items-center xl:justify-between">
            <dl className="grid w-full min-w-0 grid-cols-2 gap-4 xl:flex-1">
              <div className="min-w-0">
                <dt className="text-xs font-medium text-muted">Assigned permissions</dt>

                <dd
                  data-testid="assigned-permission-count"
                  className="mt-1.5 text-2xl font-semibold text-heading tabular-nums"
                >
                  {permissionCount}
                </dd>
              </div>

              <div className="min-w-0 border-l border-line pl-4">
                <dt className="text-xs font-medium text-muted">Role type</dt>

                <dd className="mt-2 text-sm font-medium break-normal text-heading">
                  {protectedRole ? 'Protected system role' : 'System role'}
                </dd>
              </div>
            </dl>

            {!protectedRole && editAction && (
              <div className="w-full min-w-0 [&_a]:min-h-11 [&_a]:w-full xl:w-auto xl:shrink-0 xl:[&_a]:min-h-10 xl:[&_a]:w-auto">
                {editAction}
              </div>
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="assigned-permissions-heading" className="min-w-0 space-y-3">
        <header className="flex min-w-0 flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2
              id="assigned-permissions-heading"
              className="text-base font-semibold text-heading sm:text-lg"
            >
              Assigned permissions
            </h2>

            <p className="mt-1 text-sm text-muted">Current permission assignments for this role.</p>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-muted">
            <KeyRound size={14} aria-hidden="true" />
            {permissionCount} {permissionCount === 1 ? 'permission' : 'permissions'}
          </span>
        </header>

        <AuthorizationPermissionList permissions={role.permissions} assigned />
      </section>

      <aside
        aria-label="Role security information"
        className="flex min-w-0 items-start gap-3 rounded-lg border border-primary/15 bg-primary-soft p-3 sm:p-4"
      >
        <LockKeyhole size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />

        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-heading">
            {protectedRole ? 'Protected system role' : 'Secure permission management'}
          </h2>

          <p className="mt-1 text-xs leading-relaxed text-body">
            {protectedRole
              ? 'This role is protected. Its permissions cannot be modified through the administration interface.'
              : 'Permission changes require administrator password confirmation and email OTP verification. Changes may invalidate affected user sessions.'}
          </p>
        </div>
      </aside>
    </div>
  );
}
