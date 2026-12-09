import Link from 'next/link';
import { Pencil } from 'lucide-react';

import { isEditableRole } from '@/lib/auth/role-permission.validation';

import { canManageRolePermissions } from '@/lib/server/role-permission-access';

import { requireAdminSession } from '@/lib/server/session';

import {
  ADMIN_PERMISSION,
  hasPermission,
} from '@/lib/auth/permissions';

export async function RolePermissionEditLink({
  roleCode,
}: {
  roleCode: string;
}) {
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
      className={[
        'inline-flex shrink-0 items-center justify-center gap-2',
        'rounded-lg border border-primary/30 bg-primary-soft',
        'px-4 py-2.5 text-sm font-semibold text-primary',
        'transition-colors duration-150',
        'hover:border-primary hover:bg-primary hover:text-white',
      ].join(' ')}
    >
      <Pencil size={15} aria-hidden="true" />
      Edit permissions
    </Link>
  );
}
