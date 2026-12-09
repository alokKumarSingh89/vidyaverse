import Link from 'next/link';

import { BookOpen, ChevronRight, KeyRound, ShieldCheck, Users } from 'lucide-react';

import { ADMIN_PERMISSION, hasPermission } from '@/lib/auth/permissions';

const quickActions = [
  {
    title: 'Curriculum',
    description: 'Manage academic content',
    href: '/curricula',
    icon: BookOpen,
    permission: ADMIN_PERMISSION.CURRICULUM_READ,
  },
  {
    title: 'Users',
    description: 'Manage platform accounts',
    href: '/users',
    icon: Users,
    permission: ADMIN_PERMISSION.USER_LIST,
  },
  {
    title: 'Roles',
    description: 'Review platform roles',
    href: '/access-management/roles',
    icon: ShieldCheck,
    permission: ADMIN_PERMISSION.ROLE_READ,
  },
  {
    title: 'Permissions',
    description: 'Explore access privileges',
    href: '/access-management/permissions',
    icon: KeyRound,
    permission: ADMIN_PERMISSION.PERMISSION_READ,
  },
] as const;

interface Props {
  readonly permissions: Parameters<typeof hasPermission>[0];
}

export function DashboardQuickAccess({ permissions }: Props) {
  const actions = quickActions.filter((action) => hasPermission(permissions, action.permission));

  if (actions.length === 0) return null;

  return (
    <section aria-labelledby="dashboard-quick-access">
      <div className="mb-3">
        <h2 id="dashboard-quick-access" className="text-base font-semibold text-heading sm:text-lg">
          Quick access
        </h2>

        <p className="mt-1 text-sm text-muted">Open your available administration features.</p>
      </div>

      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        {actions.map((action) => {
          const Icon = action.icon;

          return (
            <Link
              key={action.href}
              href={action.href}
              className="admin-panel group flex min-w-0 items-center gap-3 p-4 transition-colors hover:border-primary/40 hover:bg-primary-soft/30"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                <Icon size={20} aria-hidden="true" />
              </span>

              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-heading">{action.title}</span>

                <span className="mt-1 block text-xs leading-relaxed text-muted">
                  {action.description}
                </span>
              </span>

              <ChevronRight
                size={17}
                aria-hidden="true"
                className="shrink-0 text-muted group-hover:text-primary"
              />
            </Link>
          );
        })}
      </div>
    </section>
  );
}
