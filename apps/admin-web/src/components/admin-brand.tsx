import Link from 'next/link';

import { GraduationCap } from 'lucide-react';

interface AdminBrandProps {
  readonly collapsed?: boolean;
}

export function AdminBrand({ collapsed = false }: AdminBrandProps) {
  return (
    <Link
      href="/"
      aria-label="VidyaVerse administration home"
      className={[
        'flex min-w-0 items-center gap-3 rounded-lg',
        collapsed ? 'justify-center' : '',
      ].join(' ')}
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-white">
        <GraduationCap size={22} strokeWidth={1.8} aria-hidden="true" />
      </span>

      {!collapsed && (
        <span className="min-w-0">
          <span className="block truncate text-base font-bold tracking-tight text-heading">
            VidyaVerse
          </span>

          <span className="block text-xs text-muted">Administration</span>
        </span>
      )}
    </Link>
  );
}
