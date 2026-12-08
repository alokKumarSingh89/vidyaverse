import type { UserStatus, AdminUserRole } from '@/lib/auth/admin-user.types';

const statusStyles: Record<UserStatus, string> = {
  ACTIVE: 'bg-emerald-50 text-emerald-700',
  PENDING_VERIFICATION: 'bg-amber-50 text-amber-700',
  SUSPENDED: 'bg-red-50 text-red-700',
  DEACTIVATED: 'bg-slate-100 text-slate-600',
};

export function UserStatusBadge({ status }: { status: UserStatus }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusStyles[status]}`}
    >
      {status.replaceAll('_', ' ')}
    </span>
  );
}

export function UserRoleBadges({ roles }: { roles: readonly AdminUserRole[] }) {
  if (roles.length === 0) {
    return <span className="text-xs text-muted">No roles</span>;
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {roles.map((role) => (
        <span
          key={role.code}
          className={[
            'rounded-md px-2 py-1 text-xs font-medium',
            role.code === 'SUPER_ADMIN'
              ? 'bg-indigo-50 text-indigo-700'
              : 'bg-slate-100 text-slate-700',
          ].join(' ')}
        >
          {role.name}
        </span>
      ))}
    </div>
  );
}
