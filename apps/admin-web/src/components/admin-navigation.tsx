'use client';

import Link from 'next/link';

import { usePathname } from 'next/navigation';

import { BookOpen, LayoutDashboard } from 'lucide-react';

import { ADMIN_PERMISSION, hasPermission } from '@/lib/auth/permissions';

const navigation = [
  {
    href: '/',
    label: 'Overview',
    icon: LayoutDashboard,
    permission: ADMIN_PERMISSION.CURRICULUM_READ,
  },
  {
    href: '/curricula',
    label: 'Curriculum',
    icon: BookOpen,
    permission: ADMIN_PERMISSION.CURRICULUM_READ,
  },
];

export function AdminNavigation({ permissions }: { permissions: readonly string[] }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Administration navigation" className="flex gap-2 lg:flex-col">
      {navigation
        .filter((item) => hasPermission(permissions, item.permission))
        .map((item) => {
          const active =
            item.href === '/'
              ? pathname === '/'
              : pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={[
                'flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium',
                active ? 'bg-primary-soft text-primary' : 'text-body hover:bg-surface-muted',
              ].join(' ')}
            >
              <item.icon size={19} />
              {item.label}
            </Link>
          );
        })}
    </nav>
  );
}
