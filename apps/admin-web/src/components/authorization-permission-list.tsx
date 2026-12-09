import { KeyRound, Layers, CheckCircle2 } from 'lucide-react';

import type { PermissionCatalogItem } from '@/lib/auth/authorization-catalog.types';

import { groupPermissions } from '@/lib/auth/authorization-catalog.utils';

interface Props {
  readonly permissions: readonly PermissionCatalogItem[];
  readonly assigned?: boolean;
}

export function AuthorizationPermissionList({ permissions, assigned = false }: Props) {
  const groups = groupPermissions(permissions);

  if (groups.length === 0) {
    return (
      <section className="admin-panel min-w-0 px-4 py-8 text-center">
        <span className="mx-auto mb-3 flex size-11 items-center justify-center rounded-xl bg-surface-muted text-muted">
          <KeyRound size={22} aria-hidden="true" />
        </span>

        <h2 className="text-sm font-semibold text-heading">
          {assigned ? 'No permissions assigned' : 'No permissions found'}
        </h2>

        <p className="mt-2 text-sm text-muted">
          {assigned ? 'This role has no permission assignments.' : 'Try another search term.'}
        </p>
      </section>
    );
  }

  return (
    <div className="min-w-0 space-y-3">
      {groups.map((group) => (
        <section
          key={group.code}
          aria-label={group.label + ' permissions'}
          className="admin-panel min-w-0 overflow-hidden"
        >
          <header className="flex min-w-0 flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-muted/70 px-3 py-3 sm:px-4">
            <div className="flex min-w-0 items-center gap-2">
              <Layers size={17} aria-hidden="true" className="shrink-0 text-muted" />

              <h2 className="text-sm font-semibold wrap-anywhere text-heading">{group.label}</h2>
            </div>

            <span className="shrink-0 text-xs font-medium text-muted tabular-nums">
              {group.items.length} {group.items.length === 1 ? 'permission' : 'permissions'}
            </span>
          </header>

          <ul className="min-w-0 divide-y divide-line">
            {group.items.map((permission) => (
              <li
                key={permission.id}
                className="flex min-w-0 items-start gap-2.5 px-3 py-3 sm:gap-3 sm:px-4"
              >
                <span
                  aria-hidden="true"
                  className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary-soft text-primary"
                >
                  <KeyRound size={15} />
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-3 gap-y-1">
                    <h3 className="min-w-0 text-sm font-medium wrap-anywhere text-heading">
                      {permission.name}
                    </h3>

                    {assigned && (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-success-soft px-1.5 py-0.5 text-xs font-medium text-success">
                        <CheckCircle2 size={12} aria-hidden="true" />
                        Assigned
                      </span>
                    )}
                  </div>

                  <p className="mt-1 text-xs wrap-anywhere text-muted">{permission.code}</p>

                  {permission.description && (
                    <p className="mt-1.5 text-xs leading-relaxed wrap-anywhere text-body sm:text-sm">
                      {permission.description}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
