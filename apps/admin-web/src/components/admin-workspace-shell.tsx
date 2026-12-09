'use client';

import { useState } from 'react';

import type { ReactNode } from 'react';

import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';

import { AdminBrand } from './admin-brand';
import { AdminNavigation } from './admin-navigation';
import { AdminWorkspaceHeader } from './admin-workspace-header';

interface AdminWorkspaceShellProps {
  readonly permissions: readonly string[];
  readonly children: ReactNode;
}

export function AdminWorkspaceShell({ permissions, children }: AdminWorkspaceShellProps) {
  const [collapsed, setCollapsed] = useState(false);

  const collapseLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar';

  return (
    <div className="admin-workspace" data-collapsed={collapsed}>
      <a href="#workspace-content" className="vv-skip-link">
        Skip to main content
      </a>

      <aside aria-label="Administration sidebar" className="admin-sidebar">
        <div
          className={[
            'flex min-h-16 shrink-0 items-center border-b border-line',
            collapsed ? 'justify-center px-2' : 'px-4',
          ].join(' ')}
        >
          <AdminBrand collapsed={collapsed} />
        </div>

        <div className={['admin-sidebar-scroll py-5', collapsed ? 'px-2' : 'px-3'].join(' ')}>
          <AdminNavigation permissions={permissions} collapsed={collapsed} />
        </div>

        <div className="shrink-0 border-t border-line p-3">
          <button
            type="button"
            aria-label={collapseLabel}
            aria-expanded={!collapsed}
            title={collapseLabel}
            onClick={() => setCollapsed((previous) => !previous)}
            className={[
              'vv-button-ghost w-full',
              collapsed ? 'justify-center px-0' : 'justify-start',
            ].join(' ')}
          >
            {collapsed ? (
              <PanelLeftOpen size={18} aria-hidden="true" />
            ) : (
              <PanelLeftClose size={18} aria-hidden="true" />
            )}

            {!collapsed && <span>Collapse sidebar</span>}
          </button>
        </div>
      </aside>

      <div className="admin-workspace-body">
        <AdminWorkspaceHeader permissions={permissions} />

        <main id="workspace-content" tabIndex={-1} className="admin-workspace-content">
          {children}
        </main>
      </div>
    </div>
  );
}
