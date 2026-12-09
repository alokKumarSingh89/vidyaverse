import Link from 'next/link';
import { notFound } from 'next/navigation';

import { ArrowLeft, ShieldCheck, KeyRound } from 'lucide-react';

import { AdminAccessDenied } from '@/components/admin-access-denied';
import { AuthorizationPermissionList } from '@/components/authorization-permission-list';
import { RolePermissionEditLink } from '@/components/role-permission-edit-link';

import { ADMIN_PERMISSION } from '@/lib/auth/permissions';
import { isRoleCode } from '@/lib/auth/authorization-catalog.validation';

import {
  catalogRequest,
  requireCatalogAccess,
} from '@/lib/server/authorization-catalog-access';

import { getRole } from '@/lib/server/authorization-catalog-client';

interface Props {
  readonly params: Promise<{
    roleCode: string;
  }>;
}

export default async function RoleDetailsPage({ params }: Props) {
  const session = await requireCatalogAccess(
    ADMIN_PERMISSION.ROLE_READ,
  );

  if (!session) {
    return <AdminAccessDenied />;
  }

  const { roleCode } = await params;

  if (!isRoleCode(roleCode)) {
    notFound();
  }

  const role = await catalogRequest(
    () => getRole(session.token, roleCode),
  );

  if (!role) {
    return <AdminAccessDenied />;
  }

  return (
    <div className="space-y-7">
      <Link
        href="/access-management/roles"
        className="inline-flex items-center gap-2 text-sm font-medium text-primary"
      >
        <ArrowLeft size={17} aria-hidden="true" />
        Back to roles
      </Link>

      <section className="admin-panel overflow-hidden">
        <div className="flex flex-col gap-5 p-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <span className="shrink-0 rounded-2xl bg-primary-soft p-4 text-primary">
              <ShieldCheck size={28} aria-hidden="true" />
            </span>

            <div className="min-w-0">
              <p className="mb-1 text-xs font-semibold tracking-wider text-primary uppercase">
                Role configuration
              </p>

              <h1 className="text-2xl font-bold tracking-tight text-heading">
                {role.name}
              </h1>

              <p className="mt-1 text-xs font-medium text-muted">
                {role.code}
              </p>

              {role.description && (
                <p className="mt-3 text-sm leading-6 text-body">
                  {role.description}
                </p>
              )}
            </div>
          </div>

          <div className="shrink-0 sm:pt-1">
            <RolePermissionEditLink roleCode={role.code} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 border-t border-line bg-surface-muted/40 px-6 py-5">
          <div className="flex items-center gap-3">
            <span className="rounded-lg bg-primary-soft p-2.5 text-primary">
              <KeyRound size={18} aria-hidden="true" />
            </span>

            <div>
              <p className="text-xs text-muted">Assigned permissions</p>

              <p className="mt-1 text-xl font-bold text-heading">
                {role.permissions.length}
              </p>
            </div>
          </div>

          <div className="border-l border-line pl-4">
            <p className="text-xs text-muted">Role type</p>

            <p className="mt-1 text-sm font-semibold text-heading">
              {role.code === 'SUPER_ADMIN'
                ? 'Protected system role'
                : 'System role'}
            </p>
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold text-heading">
            Assigned permissions
          </h2>

          <p className="mt-1 text-sm text-muted">
            Current permission assignments for this role.
          </p>
        </div>

        <AuthorizationPermissionList
          permissions={role.permissions}
          assigned
        />
      </section>
    </div>
  );
}
