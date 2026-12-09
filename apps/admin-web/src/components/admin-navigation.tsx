'use client';

import Link from 'next/link';

import { usePathname } from 'next/navigation';

import { BookOpen, KeyRound, LayoutDashboard, Library, ShieldCheck, Users } from 'lucide-react';

import { ADMIN_PERMISSION, hasPermission } from '@/lib/auth/permissions';

import { canAccessAcademicCatalog } from '@/lib/auth/academic-catalog';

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
      {
        href: '/academic-catalog',
        label: 'Academic catalog',
        icon: Library,
        permission: '',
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

interface AdminNavigationProps {
  readonly permissions: readonly string[];
  readonly collapsed?: boolean;
  readonly onNavigate?: () => void;
}

export function AdminNavigation({
  permissions,
  collapsed = false,
  onNavigate,
}: AdminNavigationProps) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Administration navigation"
      className={['space-y-5', collapsed ? 'admin-navigation-collapsed' : ''].join(' ')}
    >
      {groups.map((group) => {
        const items = group.items.filter((item) =>
          item.href === '/academic-catalog'
            ? canAccessAcademicCatalog(permissions)
            : hasPermission(permissions, item.permission),
        );

        if (items.length === 0) {
          return null;
        }

        return (
          <section key={group.label}>
            <p
              className={
                collapsed
                  ? 'sr-only'
                  : 'mb-2 px-3 text-[11px] font-semibold tracking-wider text-muted uppercase'
              }
            >
              {group.label}
            </p>

            <div className="flex flex-col gap-1">
              {items.map((item) => {
                const active =
                  item.href === '/'
                    ? pathname === '/'
                    : pathname === item.href || pathname.startsWith(item.href + '/');

                const Icon = item.icon;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-label={item.label}
                    aria-current={active ? 'page' : undefined}
                    title={collapsed ? item.label : undefined}
                    onClick={onNavigate}
                    className="admin-navigation-link"
                  >
                    <Icon size={18} strokeWidth={1.8} aria-hidden="true" />

                    {!collapsed && <span className="min-w-0">{item.label}</span>}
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
