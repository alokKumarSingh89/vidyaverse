'use client';

import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Database,
  HelpCircle,
  Layers,
  RefreshCw,
  Server,
} from 'lucide-react';

import type { LucideIcon } from 'lucide-react';

import { useSystemHealth } from '@/hooks/use-system-health';

import type { ComponentHealth, ComponentStatus } from '@/lib/server/identity-health.types';

const STATUS_CONFIG = {
  operational: {
    label: 'Operational',
    className: 'text-success',
    icon: CheckCircle2,
  },
  unavailable: {
    label: 'Unavailable',
    className: 'text-danger',
    icon: AlertCircle,
  },
  unknown: {
    label: 'Unknown',
    className: 'text-muted',
    icon: HelpCircle,
  },
} satisfies Record<
  ComponentStatus,
  {
    label: string;
    className: string;
    icon: LucideIcon;
  }
>;

interface HealthCardProps {
  title: string;
  icon: LucideIcon;
  health?: ComponentHealth;
}

function HealthCard({ title, icon: Icon, health }: HealthCardProps) {
  const status = health?.status ?? 'unknown';

  const config = STATUS_CONFIG[status];

  const StatusIcon = config.icon;

  return (
    <article
      className="
        rounded-2xl border border-line
        bg-surface p-5 shadow-card
      "
    >
      <div className="flex items-center justify-between">
        <div
          className="
            flex size-11 items-center justify-center
            rounded-xl bg-primary-soft text-primary
          "
        >
          <Icon size={22} aria-hidden="true" />
        </div>

        <StatusIcon size={20} className={config.className} aria-hidden="true" />
      </div>

      <h3 className="mt-5 text-sm font-medium text-muted">{title}</h3>

      <p
        className={`
          mt-1 text-lg font-semibold
          ${config.className}
        `}
      >
        {config.label}
      </p>

      <p className="mt-2 text-xs text-muted">
        {health?.latencyMs != null ? `${health.latencyMs} ms response time` : 'Latency unavailable'}
      </p>
    </article>
  );
}

export function ServiceStatus() {
  const { data, loading, error, autoRefresh, setAutoRefresh, refresh } = useSystemHealth();

  const overallStatus = data?.status;

  const overallLabel =
    overallStatus === 'operational'
      ? 'All systems operational'
      : overallStatus === 'degraded'
        ? 'Infrastructure degraded'
        : overallStatus === 'unavailable'
          ? 'Identity service unavailable'
          : 'Checking system health';

  return (
    <section
      className="
        mx-auto w-full max-w-6xl space-y-6
      "
    >
      <header
        className="
          flex flex-col gap-4
          sm:flex-row sm:items-center
          sm:justify-between
        "
      >
        <div>
          <div
            className="
              mb-2 text-xs font-semibold uppercase
              tracking-wider text-primary
            "
          >
            Engineering workspace
          </div>

          <h1
            className="
              text-2xl font-bold tracking-tight
              text-heading sm:text-3xl
            "
          >
            System diagnostics
          </h1>

          <p className="mt-2 text-sm text-muted">Monitor identity and infrastructure health.</p>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void refresh()}
          className="
            inline-flex items-center justify-center
            gap-2 rounded-xl border border-line
            bg-surface px-4 py-2.5 text-sm
            font-medium text-heading
            hover:bg-surface-muted
            disabled:cursor-not-allowed
            disabled:opacity-50
          "
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} aria-hidden="true" />

          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </header>

      {error && (
        <div
          role="alert"
          className="
            rounded-xl border border-line
            bg-warning-soft p-4 text-sm text-warning
          "
        >
          {error}

          {data && (
            <span className="mt-1 block">
              Displaying last known results. Current status is unconfirmed.
            </span>
          )}
        </div>
      )}

      <div
        className="
          flex flex-wrap items-center
          justify-between gap-4 rounded-2xl
          border border-line bg-surface p-5
        "
      >
        <div className="flex items-center gap-3">
          <Activity
            size={24}
            className={
              error
                ? 'text-warning'
                : overallStatus === 'operational'
                  ? 'text-success'
                  : 'text-muted'
            }
            aria-hidden="true"
          />

          <div>
            <p role="status" className="font-semibold text-heading">
              {error ? 'Current health unconfirmed' : overallLabel}
            </p>

            <p className="mt-1 text-xs text-muted">
              {data
                ? `Last checked: ${new Date(data.checkedAt).toLocaleTimeString()}`
                : 'Waiting for first response'}
            </p>
          </div>
        </div>

        <label
          className="
            flex cursor-pointer items-center
            gap-2 text-sm text-body
          "
        >
          <input
            type="checkbox"
            checked={autoRefresh}
            onChange={(event) => setAutoRefresh(event.target.checked)}
            className="size-4 accent-primary"
          />
          Auto-refresh (15s)
        </label>
      </div>

      <div
        className="
          grid grid-cols-1 gap-4
          sm:grid-cols-2 lg:grid-cols-3
        "
      >
        <HealthCard title="Identity API" icon={Server} health={data?.components.application} />

        <HealthCard title="PostgreSQL" icon={Database} health={data?.components.database} />

        <HealthCard title="Redis" icon={Layers} health={data?.components.redis} />
      </div>

      <footer
        className="
          rounded-xl border border-line
          bg-surface-muted p-4 text-xs
          leading-relaxed text-muted
        "
      >
        Development diagnostics only. Dependency health does not guarantee that every business
        operation is available.
      </footer>
    </section>
  );
}

export default ServiceStatus;
