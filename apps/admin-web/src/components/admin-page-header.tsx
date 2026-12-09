import type { ReactNode } from 'react';

import Link from 'next/link';

import { ChevronRight } from 'lucide-react';

export interface AdminBreadcrumb {
  readonly label: string;
  readonly href?: string;
}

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
      {breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-2 text-xs">
            {breadcrumbs.map((item, index) => {
              const last = index === breadcrumbs.length - 1;

              return (
                <li key={index} className="flex min-w-0 items-center gap-2">
                  {index > 0 && (
                    <ChevronRight size={12} className="shrink-0 text-muted" aria-hidden="true" />
                  )}

                  {item.href && !last ? (
                    <Link href={item.href} className="break-words text-muted hover:text-primary">
                      {item.label}
                    </Link>
                  ) : (
                    <span
                      aria-current={last ? 'page' : undefined}
                      className="break-words font-medium text-heading"
                    >
                      {item.label}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>
      )}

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
