import { notFound } from 'next/navigation';

import { AccessDenied } from '@/components/access-denied';
import { AdminUserDetails } from '@/components/admin-user-details';

import { ADMIN_PERMISSION, hasPermission } from '@/lib/auth/permissions';

import { isUuid } from '@/lib/auth/admin-user.validation';

import { getAdminUser } from '@/lib/server/admin-user-client';
import { requireAdminSession } from '@/lib/server/session';
import { ServiceError } from '@/lib/server/service-client';

export default async function UserDetailsPage({ params }: { params: Promise<{ userId: string }> }) {
  const { token, principal } = await requireAdminSession();

  if (!hasPermission(principal.permissions, ADMIN_PERMISSION.USER_READ)) {
    return <AccessDenied />;
  }

  const { userId } = await params;

  if (!isUuid(userId)) notFound();

  const user = await getAdminUser(token, userId).catch((error: unknown) => {
    if (error instanceof ServiceError) {
      if (error.status === 404) notFound();
      if (error.status === 403) return null;
    }

    throw error;
  });

  if (!user) return <AccessDenied />;

  const canListUsers = hasPermission(principal.permissions, ADMIN_PERMISSION.USER_LIST);

  return <AdminUserDetails user={user} canListUsers={canListUsers} />;
}
