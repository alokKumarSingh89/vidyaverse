import { KeyRound } from 'lucide-react';

import type {
  PermissionCatalogItem,
} from '@/lib/auth/authorization-catalog.types';

import {
  groupPermissions,
} from '@/lib/auth/authorization-catalog.utils';

export function AuthorizationPermissionList({
  permissions,
  assigned = false,
}: {
  readonly permissions: readonly PermissionCatalogItem[];
  readonly assigned?: boolean;
}) {
  const groups = groupPermissions(permissions);

  if (groups.length === 0) {
    return (
      <section className="admin-panel p-8 text-center">
        <KeyRound
          size={30}
          className="mx-auto mb-3 text-muted"
        />

        <h2 className="font-semibold text-heading">
          {assigned
            ? 'No permissions assigned'
            : 'No permissions found'}
        </h2>

        <p className="mt-2 text-sm text-muted">
          {assigned
            ? 'This role has no permission assignments.'
            : 'Try another search term.'}
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      {groups.map((group) => (
        <section
          key={group.code}
          className="admin-panel overflow-hidden"
        >
          <header className="flex items-center justify-between border-b border-line bg-surface-muted px-5 py-4">
            <h2 className="font-semibold text-heading">
              {group.label}
            </h2>

            <span className="text-xs text-muted">
              {group.items.length} permissions
            </span>
          </header>

          <ul className="divide-y divide-line">
            {group.items.map((permission) => (
              <li
                key={permission.id}
                className="flex items-start gap-3 px-5 py-4"
              >
                <KeyRound
                  size={18}
                  className="mt-1 shrink-0 text-primary"
                />

                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-medium text-heading">
                    {permission.name}
                  </h3>

                  <p className="mt-1 text-xs break-all text-muted">
                    {permission.code}
                  </p>

                  {permission.description && (
                    <p className="mt-2 text-sm text-body">
                      {permission.description}
                    </p>
                  )}
                </div>

                {assigned && (
                  <span className="rounded-full bg-surface-muted px-2.5 py-1 text-xs font-medium text-body">
                    Assigned
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
