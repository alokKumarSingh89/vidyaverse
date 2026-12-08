import Link from 'next/link';

import {
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';

import type {
  RoleCatalogItem,
} from '@/lib/auth/authorization-catalog.types';

export function AuthorizationRoleList({
  roles,
}: {
  readonly roles: readonly RoleCatalogItem[];
}) {
  if (roles.length === 0) {
    return (
      <section className="admin-panel p-10 text-center">
        <ShieldCheck
          size={32}
          className="mx-auto mb-3 text-muted"
        />

        <h2 className="font-semibold text-heading">
          No roles found
        </h2>

        <p className="mt-2 text-sm text-muted">
          Try another search term.
        </p>
      </section>
    );
  }

  return (
    <section className="grid gap-4 xl:grid-cols-2">
      {roles.map((role) => (
        <Link
          key={role.id}
          href={`/access-management/roles/${encodeURIComponent(role.code)}`}
          className="admin-panel block p-5 transition-colors hover:border-primary"
        >
          <div className="flex items-start gap-4">
            <span className="rounded-xl bg-primary-soft p-3 text-primary">
              <ShieldCheck size={23} />
            </span>

            <div className="min-w-0 flex-1">
              <h2 className="font-semibold text-heading">
                {role.name}
              </h2>

              <p className="mt-1 text-xs break-all text-muted">
                {role.code}
              </p>

              {role.description && (
                <p className="mt-3 text-sm text-body">
                  {role.description}
                </p>
              )}
            </div>

            <ChevronRight
              size={18}
              className="mt-2 shrink-0 text-muted"
            />
          </div>

          <div className="mt-5 border-t border-line pt-4">
            <span className="rounded-full bg-surface-muted px-3 py-1 text-xs font-medium text-body">
              {role.permissions.length} assigned permissions
            </span>
          </div>
        </Link>
      ))}
    </section>
  );
}
