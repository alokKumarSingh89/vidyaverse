import Link from 'next/link';

import { ChevronRight } from 'lucide-react';

export interface AdminBreadcrumb {
  readonly label: string;
  readonly href?: string;
}

interface Props {
  readonly items: readonly AdminBreadcrumb[];
}

export function AdminBreadcrumbs({ items }: Props) {
  if (items.length === 0) {
    return null;
  }

  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
        {items.map((item, index) => {
          const last = index === items.length - 1;

          return (
            <li key={index} className="flex min-w-0 items-center gap-2">
              {index > 0 && (
                <ChevronRight size={12} className="shrink-0 text-muted" aria-hidden="true" />
              )}

              {item.href && !last ? (
                <Link
                  href={item.href}
                  className="wrap-anywhere text-muted transition-colors hover:text-primary"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  aria-current={last ? 'page' : undefined}
                  className="wrap-anywhere font-medium text-heading"
                >
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
