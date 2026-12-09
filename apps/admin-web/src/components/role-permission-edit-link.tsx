import Link from 'next/link';
import { Pencil } from 'lucide-react';

import { isEditableRole } from '@/lib/auth/role-permission.validation';

import { canManageRolePermissions } from '@/lib/server/role-permission-access';

import { requireAdminSession } from '@/lib/server/session';

import { ADMIN_PERMISSION, hasPermission } from '@/lib/auth/permissions';

export async function RolePermissionEditLink({ roleCode }: { roleCode: string }) {
  if (!isEditableRole(roleCode)) return null;

  const { token, principal } = await requireAdminSession();

  if (
    !hasPermission(principal.permissions, ADMIN_PERMISSION.ROLE_READ) ||
    !hasPermission(principal.permissions, ADMIN_PERMISSION.PERMISSION_READ) ||
    !(await canManageRolePermissions(token))
  ) {
    return null;
  }
  const href = '/access-management/roles/' + roleCode + '/edit';
  return (
    <Link href={href} className="admin-button inline-flex items-center gap-2">
      <Pencil className="size-4" aria-hidden="true" />
      Edit permissions
    </Link>
  );
}
