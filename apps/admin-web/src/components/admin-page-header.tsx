import type { ReactNode } from 'react';

import { AdminBreadcrumbs, type AdminBreadcrumb } from './admin-breadcrumbs';

export type { AdminBreadcrumb } from './admin-breadcrumbs';

interface AdminPageHeaderProps {
  readonly title: string;
  readonly description?: string;
  readonly breadcrumbs?: readonly AdminBreadcrumb[];
  readonly icon?: ReactNode;
  readonly actions?: ReactNode;
}

export function AdminPageHeader({
  title,
  description,
  breadcrumbs = [],
  icon,
  actions,
}: AdminPageHeaderProps) {
  return (
    <header className="space-y-4">
      <AdminBreadcrumbs items={breadcrumbs} />

      <div className="vv-page-header">
        <div className="flex min-w-0 items-start gap-3">
          {icon && (
            <span
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary"
            >
              {icon}
            </span>
          )}

          <div className="min-w-0">
            <h1 className="vv-page-title">{title}</h1>

            {description && <p className="vv-description mt-2">{description}</p>}
          </div>
        </div>

        {actions && <div className="vv-page-actions">{actions}</div>}
      </div>
    </header>
  );
}
