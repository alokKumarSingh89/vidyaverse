import Link from 'next/link';

import { notFound } from 'next/navigation';

import {
  ArrowLeft,
  ShieldCheck,
} from 'lucide-react';

import { AdminAccessDenied } from '@/components/admin-access-denied';

import { AuthorizationPermissionList } from '@/components/authorization-permission-list';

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

export default async function RoleDetailsPage({
  params,
}: Props) {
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

  const role = await catalogRequest(() =>
    getRole(session.token, roleCode),
  );

  if (!role) {
    return <AdminAccessDenied />;
  }

  return (
    <div className="space-y-6">
      <Link
        href="/access-management/roles"
        className="inline-flex items-center gap-2 text-sm font-medium text-primary"
      >
        <ArrowLeft size={17} />
        Back to roles
      </Link>

      <section className="admin-panel p-6">
        <div className="flex items-start gap-4">
          <span className="rounded-2xl bg-primary-soft p-4 text-primary">
            <ShieldCheck size={30} />
          </span>

          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold text-heading">
              {role.name}
            </h1>

            <p className="mt-1 text-sm text-muted">
              {role.code}
            </p>

            {role.description && (
              <p className="mt-3 text-sm text-body">
                {role.description}
              </p>
            )}
          </div>
        </div>

        <div className="mt-6 border-t border-line pt-5">
          <p className="text-xs text-muted">
            Assigned permissions
          </p>

          <p className="mt-1 text-2xl font-bold text-heading">
            {role.permissions.length}
          </p>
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
