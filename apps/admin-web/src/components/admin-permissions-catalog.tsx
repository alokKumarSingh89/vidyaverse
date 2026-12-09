import Link from 'next/link';
import type { ReactNode } from 'react';

import { KeyRound, Layers, Search, ShieldCheck } from 'lucide-react';

import type { PermissionCatalogItem } from '@/lib/auth/authorization-catalog.types';

import { filterCatalog, groupPermissions } from '@/lib/auth/authorization-catalog.utils';

import { CatalogSearch } from './catalog-search';

import { AuthorizationPermissionList } from './authorization-permission-list';

interface Props {
  readonly permissions: readonly PermissionCatalogItem[];
  readonly search: string;
}

interface StatProps {
  readonly label: string;
  readonly value: number;
  readonly icon: ReactNode;
}

function PermissionStat({ label, value, icon }: StatProps) {
  return (
    <div className="admin-panel min-w-0 p-3 sm:p-4">
      <div className="flex min-w-0 items-center gap-2.5">
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary sm:size-9"
        >
          {icon}
        </span>

        <dd className="text-xl font-semibold tracking-tight text-heading tabular-nums sm:text-2xl">
          {value}
        </dd>
      </div>

      <dt className="mt-2 text-xs font-medium leading-relaxed text-muted sm:text-sm">{label}</dt>
    </div>
  );
}

export function AdminPermissionsCatalog({ permissions, search }: Props) {
  const matchingPermissions = filterCatalog(permissions, search);

  const registeredGroups = groupPermissions(permissions);

  const matchingGroups = groupPermissions(matchingPermissions);

  const hasSearch = search.length > 0;

  const action = '/access-management/permissions';

  return (
    <div className="min-w-0 space-y-5 sm:space-y-6">
      <header className="min-w-0">
        <p className="mb-2 text-xs font-medium text-muted">Access management / Permissions</p>

        <h1 className="text-xl font-semibold tracking-tight text-heading sm:text-2xl">
          Permissions
        </h1>

        <p className="mt-1.5 text-sm leading-relaxed text-muted">
          Explore registered platform permissions and their purpose.
        </p>
      </header>

      <dl
        aria-label="Permission catalog statistics"
        className="grid min-w-0 grid-cols-1 gap-3 min-[360px]:grid-cols-2 md:grid-cols-3"
      >
        <PermissionStat
          label="Registered permissions"
          value={permissions.length}
          icon={<KeyRound size={17} />}
        />

        <PermissionStat
          label="Permission groups"
          value={registeredGroups.length}
          icon={<Layers size={17} />}
        />

        <PermissionStat
          label="Matching permissions"
          value={matchingPermissions.length}
          icon={<Search size={17} />}
        />
      </dl>

      <section aria-labelledby="permission-directory-heading" className="admin-panel min-w-0 p-4">
        <header className="mb-4 min-w-0">
          <h2 id="permission-directory-heading" className="text-base font-semibold text-heading">
            Permission directory
          </h2>

          <p className="mt-1 text-xs leading-relaxed text-muted">
            Search registered permissions by name or code.
          </p>
        </header>

        <CatalogSearch action={action} search={search} placeholder="Search permissions" embedded />

        {hasSearch && (
          <div className="mt-3 min-w-0 border-t border-line pt-3">
            <p className="text-xs leading-relaxed text-muted">
              Showing{' '}
              <span className="font-semibold text-heading">{matchingPermissions.length}</span> of{' '}
              {permissions.length} registered permissions.
            </p>

            <p className="mt-1 text-xs wrap-anywhere text-muted">Search: {search}</p>
          </div>
        )}
      </section>

      <section aria-labelledby="permission-results-heading" className="min-w-0 space-y-3">
        <header className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <h2 id="permission-results-heading" className="text-base font-semibold text-heading">
            Registered permissions
          </h2>

          <span className="text-xs text-muted tabular-nums">
            {matchingGroups.length} {matchingGroups.length === 1 ? 'group' : 'groups'}
          </span>
        </header>

        {matchingPermissions.length > 0 ? (
          <AuthorizationPermissionList permissions={matchingPermissions} />
        ) : (
          <div className="admin-panel min-w-0 px-4 py-8 text-center">
            <span className="mx-auto mb-3 flex size-11 items-center justify-center rounded-xl bg-surface-muted text-muted">
              <Search size={22} aria-hidden="true" />
            </span>

            <h3 className="text-sm font-semibold text-heading">
              {hasSearch ? 'No permissions found' : 'No registered permissions'}
            </h3>

            <p className="mt-2 text-sm leading-relaxed text-muted">
              {hasSearch
                ? 'Try another search term or reset your search.'
                : 'There are no permissions available in the catalog.'}
            </p>

            {hasSearch && (
              <Link href={action} className="vv-button-secondary mt-4">
                Reset search
              </Link>
            )}
          </div>
        )}
      </section>

      <aside
        aria-label="Permission management information"
        className="flex min-w-0 items-start gap-3 rounded-lg border border-line bg-surface-muted p-3 sm:p-4"
      >
        <ShieldCheck size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />

        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-heading">About platform permissions</h2>

          <p className="mt-1 text-xs leading-relaxed text-muted">
            This directory displays registered permissions. Permission assignments are managed
            through roles by authorized administrators.
          </p>
        </div>
      </aside>
    </div>
  );
}
