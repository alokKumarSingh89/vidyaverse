import { AdminBreadcrumbs } from '@/components/admin-breadcrumbs';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { RolePermissionEditor } from '@/components/role-permission-editor';

import { ADMIN_PERMISSION, hasPermission } from '@/lib/auth/permissions';

import { isEditableRole } from '@/lib/auth/role-permission.validation';

import { getRole, listPermissions } from '@/lib/server/authorization-catalog-client';

import { canManageRolePermissions } from '@/lib/server/role-permission-access';

import { requireAdminSession } from '@/lib/server/session';

interface Props {
  params: Promise<{
    roleCode: string;
  }>;
}

export default async function EditRolePermissionsPage({ params }: Props) {
  const { roleCode } = await params;

  if (!isEditableRole(roleCode)) {
    notFound();
  }

  const { token, principal } = await requireAdminSession();

  if (
    !hasPermission(principal.permissions, ADMIN_PERMISSION.ROLE_READ) ||
    !hasPermission(principal.permissions, ADMIN_PERMISSION.PERMISSION_READ) ||
    !(await canManageRolePermissions(token))
  ) {
    return (
      <section className="admin-panel space-y-4 p-6">
        <h1 className="text-xl font-semibold text-heading">Access denied</h1>

        <p className="text-sm text-muted">
          Only authorized Super Administrators can edit role permissions.
        </p>

        <Link href="/access-management/roles" className="admin-secondary-button">
          Return to roles
        </Link>
      </section>
    );
  }

  const [role, catalog] = await Promise.all([getRole(token, roleCode), listPermissions(token)]);

  return (
    <div className="space-y-4">
      <AdminBreadcrumbs
        items={[
          {
            label: 'Access management',
            href: '/access-management',
          },
          {
            label: 'Roles',
            href: '/access-management/roles',
          },
          {
            label: role.name,
            href: '/access-management/roles/' + role.code,
          },
          {
            label: 'Edit permissions',
          },
        ]}
      />

      <RolePermissionEditor
        roleCode={role.code}
        roleName={role.name}
        permissions={catalog.items}
        grantedPermissions={role.permissions.map((permission) => permission.code)}
      />
    </div>
  );
}
