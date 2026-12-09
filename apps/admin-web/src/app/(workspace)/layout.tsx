import type { ReactNode } from 'react';

import { AdminWorkspaceShell } from '@/components/admin-workspace-shell';

import { requireAdminSession } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

interface WorkspaceLayoutProps {
  readonly children: ReactNode;
}

export default async function WorkspaceLayout({ children }: WorkspaceLayoutProps) {
  const { principal } = await requireAdminSession();

  return <AdminWorkspaceShell permissions={principal.permissions}>{children}</AdminWorkspaceShell>;
}
