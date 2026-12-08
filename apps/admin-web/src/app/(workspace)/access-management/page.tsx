import { redirect } from 'next/navigation';

import { AdminAccessDenied } from '@/components/admin-access-denied';

import {
  ADMIN_PERMISSION,
  hasPermission,
} from '@/lib/auth/permissions';

import { requireAdminSession } from '@/lib/server/session';

export default async function AccessManagementPage() {
  const { principal } = await requireAdminSession();

  if (
    hasPermission(
      principal.permissions,
      ADMIN_PERMISSION.ROLE_READ,
    )
  ) {
    redirect('/access-management/roles');
  }

  if (
    hasPermission(
      principal.permissions,
      ADMIN_PERMISSION.PERMISSION_READ,
    )
  ) {
    redirect('/access-management/permissions');
  }

  if (
    hasPermission(
      principal.permissions,
      ADMIN_PERMISSION.USER_LIST,
    )
  ) {
    redirect('/users');
  }

  return <AdminAccessDenied />;
}
