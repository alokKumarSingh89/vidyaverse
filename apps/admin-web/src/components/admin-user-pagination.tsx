import Link from 'next/link';

import { ChevronLeft, ChevronRight } from 'lucide-react';

import type { AdminUserPage, AdminUserQuery } from '@/lib/auth/admin-user.types';

import { buildAdminUserQuery } from '@/lib/auth/admin-user.validation';

export function AdminUserPagination({
  query,
  page,
}: {
  query: AdminUserQuery;
  page: AdminUserPage;
}) {
  const { offset, limit, total, hasMore } = page.pagination;

  const start = page.items.length > 0 ? offset + 1 : 0;
  const end = page.items.length > 0 ? offset + page.items.length : 0;

  function href(nextOffset: number): string {
    return `/users?${buildAdminUserQuery({
      ...query,
      offset: nextOffset,
    })}`;
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line px-5 py-4">
      <p className="text-sm text-muted">
        Showing {start}–{end} of {total} users
      </p>

      <div className="flex gap-2">
        {offset > 0 && (
          <Link
            href={href(Math.max(0, offset - limit))}
            prefetch={false}
            className="admin-secondary-button inline-flex items-center gap-2"
          >
            <ChevronLeft size={16} />
            Previous
          </Link>
        )}

        {hasMore && offset + limit <= 10000 && (
          <Link
            href={href(offset + limit)}
            prefetch={false}
            className="admin-secondary-button inline-flex items-center gap-2"
          >
            Next
            <ChevronRight size={16} />
          </Link>
        )}
      </div>
    </div>
  );
}
