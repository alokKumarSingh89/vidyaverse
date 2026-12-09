import { notFound } from 'next/navigation';

import { AdminAccessDenied } from '@/components/admin-access-denied';

import { AdminRoleDetails } from '@/components/admin-role-details';

import { RolePermissionEditLink } from '@/components/role-permission-edit-link';

import { ADMIN_PERMISSION } from '@/lib/auth/permissions';

import { isRoleCode } from '@/lib/auth/authorization-catalog.validation';

import { catalogRequest, requireCatalogAccess } from '@/lib/server/authorization-catalog-access';

import { getRole } from '@/lib/server/authorization-catalog-client';

interface Props {
  readonly params: Promise<{
    roleCode: string;
  }>;
}

export default async function RoleDetailsPage({ params }: Props) {
  const session = await requireCatalogAccess(ADMIN_PERMISSION.ROLE_READ);

  if (!session) {
    return <AdminAccessDenied />;
  }

  const { roleCode } = await params;

  if (!isRoleCode(roleCode)) {
    notFound();
  }

  const role = await catalogRequest(() => getRole(session.token, roleCode));

  if (!role) {
    return <AdminAccessDenied />;
  }

  return (
    <AdminRoleDetails
      role={role}
      editAction={
        role.code !== 'SUPER_ADMIN' ? <RolePermissionEditLink roleCode={role.code} /> : undefined
      }
    />
  );
}
