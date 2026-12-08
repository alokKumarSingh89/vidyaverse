import type { ReactNode } from 'react';

import { GraduationCap, ShieldCheck } from 'lucide-react';

import { AdminNavigation } from '@/components/admin-navigation';
import { LogoutButton } from '@/components/logout-button';
import { requireAdminSession } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const { principal } = await requireAdminSession();

  return (
    <div className="min-h-dvh bg-canvas lg:grid lg:grid-cols-[250px_minmax(0,1fr)]">
      <aside className="border-b border-line bg-surface p-5 lg:min-h-dvh lg:border-r lg:border-b-0">
        <div className="mb-8 flex items-center gap-3">
          <span className="rounded-xl bg-primary p-2.5 text-white">
            <GraduationCap size={26} />
          </span>

          <div>
            <p className="text-xl font-bold tracking-tight text-heading">VidyaVerse</p>
            <p className="text-xs text-muted">Administration</p>
          </div>
        </div>

        <p className="mb-3 hidden px-4 text-xs font-semibold tracking-widest text-muted uppercase lg:block">
          Workspace
        </p>

        <AdminNavigation permissions={principal.permissions} />
      </aside>

      <div className="min-w-0">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line bg-surface px-5 py-4 lg:px-8">
          <div>
            <p className="text-sm font-semibold text-heading">Academic administration</p>

            <div className="mt-1 flex items-center gap-1.5 text-xs text-success">
              <ShieldCheck size={14} />
              Authorized session
            </div>
          </div>

          <LogoutButton />
        </header>

        <main className="mx-auto max-w-7xl p-5 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
