import Link from 'next/link';
import { Pencil } from 'lucide-react';

import { isEditableRole } from '@/lib/auth/role-permission.validation';
import { canManageRolePermissions } from '@/lib/server/role-permission-access';
import { requireAdminSession } from '@/lib/server/session';
import { ADMIN_PERMISSION, hasPermission } from '@/lib/auth/permissions';

interface RolePermissionEditLinkProps {
  readonly roleCode: string;
}

export async function RolePermissionEditLink({ roleCode }: RolePermissionEditLinkProps) {
  if (!isEditableRole(roleCode)) return null;

  const { token, principal } = await requireAdminSession();

  if (
    !hasPermission(principal.permissions, ADMIN_PERMISSION.ROLE_READ) ||
    !hasPermission(principal.permissions, ADMIN_PERMISSION.PERMISSION_READ) ||
    !(await canManageRolePermissions(token))
  ) {
    return null;
  }

  return (
    <Link
      href={'/access-management/roles/' + roleCode + '/edit'}
      className="vv-button-secondary inline-flex shrink-0 items-center justify-center gap-2 text-primary"
    >
      <Pencil size={15} aria-hidden="true" />

      <span>Edit permissions</span>
    </Link>
  );
}
