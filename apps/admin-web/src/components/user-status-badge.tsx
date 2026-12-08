import type { UserStatus } from '@/lib/auth/admin-user.types';

const styles: Record<UserStatus, string> = {
  ACTIVE: 'bg-emerald-50 text-emerald-700',
  PENDING_VERIFICATION: 'bg-amber-50 text-amber-700',
  SUSPENDED: 'bg-red-50 text-red-700',
  DEACTIVATED: 'bg-slate-100 text-slate-600',
};

const labels: Record<UserStatus, string> = {
  ACTIVE: 'Active',
  PENDING_VERIFICATION: 'Pending verification',
  SUSPENDED: 'Suspended',
  DEACTIVATED: 'Deactivated',
};

export function UserStatusBadge({ status }: { status: UserStatus }) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${styles[status]}`}
    >
      {labels[status]}
    </span>
  );
}
