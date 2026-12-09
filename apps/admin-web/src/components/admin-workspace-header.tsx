import { ShieldCheck } from 'lucide-react';

import { AdminMobileNavigation } from './admin-mobile-navigation';
import { LogoutButton } from './logout-button';

interface AdminWorkspaceHeaderProps {
  readonly permissions: readonly string[];
}

export function AdminWorkspaceHeader({ permissions }: AdminWorkspaceHeaderProps) {
  return (
    <header className="admin-workspace-header">
      <div className="flex min-w-0 items-center gap-2">
        <AdminMobileNavigation permissions={permissions} />

        <div className="min-w-0">
          <p className="admin-mobile-only truncate text-sm font-bold text-heading">VidyaVerse</p>

          <div className="hidden lg:block">
            <p className="text-sm font-semibold text-heading">Academic administration</p>

            <p className="mt-1 flex items-center gap-1.5 text-xs text-success">
              <ShieldCheck size={14} aria-hidden="true" />
              Authorized session
            </p>
          </div>
        </div>
      </div>

      <LogoutButton />
    </header>
  );
}
