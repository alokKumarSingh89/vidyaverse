'use client';

import { Activity, AlertCircle, CheckCircle2, Database, RefreshCw, Server } from 'lucide-react';

import { useEffect, useState } from 'react';
import type {
  ComponentHealth,
  IdentitySystemHealth as SystemHealthResult,
} from '@/lib/server/identity-health.types';

type HealthState = { status: 'checking' } | { status: 'request-failed' } | SystemHealthResult;

const unknownHealth: ComponentHealth = {
  status: 'unknown',
  latencyMs: null,
};

const statusConfig = {
  operational: {
    label: 'Operational',
    className: 'bg-success-soft text-success',
    Icon: CheckCircle2,
  },

  unavailable: {
    label: 'Unavailable',
    className: 'bg-danger-soft text-danger',
    Icon: AlertCircle,
  },

  unknown: {
    label: 'Unknown',
    className: 'bg-surface-muted text-muted',
    Icon: Activity,
  },

  checking: {
    label: 'Checking',
    className: 'bg-warning-soft text-warning',
    Icon: Activity,
  },
} as const;

function MetricCard({ label, value }: { label: string; value: number }) {
  return (
    <article className="rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-6">
      <p className="text-xs font-medium text-muted sm:text-sm">{label}</p>

      <p className="mt-3 text-3xl font-bold tabular-nums text-heading">{value}</p>
    </article>
  );
}

function ComponentCard({
  name,
  description,
  kind,
  health,
  checking,
}: {
  name: string;
  description: string;
  kind: 'application' | 'database';
  health: ComponentHealth;
  checking: boolean;
}) {
  const ComponentIcon = kind === 'application' ? Server : Database;

  const status = statusConfig[checking ? 'checking' : health.status];

  const StatusIcon = status.Icon;

  return (
    <section
      aria-label={`${name} status`}
      className="rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-7"
    >
      <div className="flex flex-wrap items-center gap-4">
        <span className="rounded-xl bg-primary-soft p-3 text-primary">
          <ComponentIcon size={26} />
        </span>

        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-heading">{name}</h2>

          <p className="mt-1 text-sm text-muted">{description}</p>
        </div>

        <span
          role="status"
          className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold ${status.className}`}
        >
          <StatusIcon size={15} />

          {status.label}
        </span>
      </div>

      <dl className="mt-6 divide-y divide-line border-y border-line">
        <div className="flex justify-between gap-4 py-4">
          <dt className="text-sm text-muted">Connectivity</dt>

          <dd className="text-sm font-medium text-heading">
            {checking
              ? 'Checking...'
              : health.status === 'operational'
                ? 'Connected'
                : health.status === 'unavailable'
                  ? 'Connection failed'
                  : 'Not determined'}
          </dd>
        </div>

        <div className="flex justify-between gap-4 py-4">
          <dt className="text-sm text-muted">Response time</dt>

          <dd className="text-sm font-medium tabular-nums text-heading">
            {health.latencyMs === null ? '—' : `${health.latencyMs} ms`}
          </dd>
        </div>
      </dl>
    </section>
  );
}

export function ServiceStatus() {
  const [health, setHealth] = useState<HealthState>({
    status: 'checking',
  });

  const [requestId, setRequestId] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function checkHealth() {
      try {
        const response = await fetch('/api/system/health', {
          cache: 'no-store',

          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
        });

        if (response.status !== 200 && response.status !== 503) {
          throw new Error('Unexpected health response');
        }

        const result: SystemHealthResult = await response.json();

        if (!controller.signal.aborted) {
          setHealth(result);
        }
      } catch {
        if (!controller.signal.aborted) {
          setHealth({
            status: 'request-failed',
          });
        }
      }
    }

    void checkHealth();

    return () => {
      controller.abort();
    };
  }, [requestId]);

  const checking = health.status === 'checking';

  const components =
    'components' in health
      ? health.components
      : {
          application: unknownHealth,
          database: unknownHealth,
        };

  const values = Object.values(components);

  const operational = values.filter((component) => component.status === 'operational').length;

  const unavailable = values.filter((component) => component.status === 'unavailable').length;

  const unknown = values.filter((component) => component.status === 'unknown').length;

  function refresh() {
    setHealth({ status: 'checking' });

    setRequestId((previous) => previous + 1);
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label="Components" value={2} />

        <MetricCard label="Operational" value={operational} />

        <MetricCard label="Unavailable" value={unavailable} />

        <MetricCard label={checking ? 'Checking' : 'Unknown'} value={unknown} />
      </div>

      <ComponentCard
        name="Identity Service"
        description="NestJS · Application liveness"
        kind="application"
        health={components.application}
        checking={checking}
      />

      <ComponentCard
        name="PostgreSQL"
        description="Prisma · Database readiness"
        kind="database"
        health={components.database}
        checking={checking}
      />

      {health.status === 'request-failed' && (
        <p role="alert" className="rounded-xl bg-danger-soft p-4 text-sm text-danger">
          Unable to contact the diagnostic endpoint. Component availability could not be determined.
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-5 shadow-card">
        <div>
          <p className="text-sm font-semibold text-heading">Last checked</p>

          <p className="mt-1 text-xs text-muted">
            {'checkedAt' in health ? new Date(health.checkedAt).toLocaleString() : 'Not available'}
          </p>
        </div>

        <button
          type="button"
          onClick={refresh}
          disabled={checking}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw size={16} className={checking ? 'motion-safe:animate-spin' : ''} />

          {checking ? 'Checking services...' : 'Refresh status'}
        </button>
      </div>
    </div>
  );
}
