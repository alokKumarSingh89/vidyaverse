'use client';

import Link from 'next/link';

import { usePathname } from 'next/navigation';

import {
  BookOpen,
  KeyRound,
  LayoutDashboard,
  ShieldCheck,
  Users,
} from 'lucide-react';

import { ADMIN_PERMISSION, hasPermission } from '@/lib/auth/permissions';

const groups = [
  {
    label: 'Workspace',
    items: [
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
    ],
  },
  {
    label: 'Access management',
    items: [
      {
        href: '/users',
        label: 'Users',
        icon: Users,
        permission: ADMIN_PERMISSION.USER_LIST,
      },
      {
        href: '/access-management/roles',
        label: 'Roles',
        icon: ShieldCheck,
        permission: ADMIN_PERMISSION.ROLE_READ,
      },
      {
        href: '/access-management/permissions',
        label: 'Permissions',
        icon: KeyRound,
        permission: ADMIN_PERMISSION.PERMISSION_READ,
      },
    ],
  },
];

export function AdminNavigation({ permissions }: { permissions: readonly string[] }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Administration navigation" className="space-y-6">
      {groups.map((group) => {
        const items = group.items.filter((item) => hasPermission(permissions, item.permission));

        if (items.length === 0) return null;

        return (
          <section key={group.label}>
            <p className="mb-3 px-4 text-xs font-semibold tracking-widest text-muted uppercase">
              {group.label}
            </p>

            <div className="flex flex-wrap gap-2 lg:flex-col">
              {items.map((item) => {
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
            </div>
          </section>
        );
      })}
    </nav>
  );
}
