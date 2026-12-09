import { AdminDashboard } from '@/components/dashboard/admin-dashboard';

import { requireAdminSession } from '@/lib/server/session';
import { listCurricula } from '@/lib/server/curriculum-client';

export default async function DashboardPage() {
  const { token, principal } = await requireAdminSession();

  const curricula = await listCurricula(token, {
    page: 1,
    limit: 5,
  });

  return <AdminDashboard curricula={curricula} permissions={principal.permissions} />;
}
