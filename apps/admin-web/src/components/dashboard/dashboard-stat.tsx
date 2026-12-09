import type { LucideIcon } from 'lucide-react';

interface DashboardStatProps {
  readonly label: string;
  readonly value: number;
  readonly description: string;
  readonly icon: LucideIcon;
  readonly tone?: 'primary' | 'success';
}

export function DashboardStat({
  label,
  value,
  description,
  icon: Icon,
  tone = 'primary',
}: DashboardStatProps) {
  const iconStyle =
    tone === 'success' ? 'bg-success-soft text-success' : 'bg-primary-soft text-primary';

  return (
    <article className="admin-panel min-w-0 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-muted">{label}</p>

        <span
          className={[
            'inline-flex size-9 shrink-0 items-center justify-center rounded-lg',
            iconStyle,
          ].join(' ')}
        >
          <Icon size={18} aria-hidden="true" />
        </span>
      </div>

      <p className="mt-2 text-2xl font-semibold tracking-tight text-heading tabular-nums sm:text-3xl">
        {value.toLocaleString('en-IN')}
      </p>

      <p className="mt-2 text-xs leading-relaxed text-muted">{description}</p>
    </article>
  );
}
