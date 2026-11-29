'use client';

import { Activity, AlertCircle, CheckCircle2, RefreshCw, Server } from 'lucide-react';

import { useEffect, useState } from 'react';

import type { IdentityHealthResult } from '@/lib/server/identity-client';

type HealthState = { status: 'checking' } | { status: 'request-failed' } | IdentityHealthResult;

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
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]),
        });

        if (response.status !== 200 && response.status !== 503) {
          throw new Error('Unexpected health response');
        }

        const result: IdentityHealthResult = await response.json();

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

  const isChecking = health.status === 'checking';
  const isOperational = health.status === 'operational';
  const isUnavailable = health.status === 'unavailable' || health.status === 'request-failed';
  const statusLabel = isChecking ? 'Checking' : isOperational ? 'Operational' : 'Unavailable';
  const statusClass = isChecking
    ? 'bg-warning-soft text-warning'
    : isOperational
      ? 'bg-success-soft text-success'
      : 'bg-danger-soft text-danger';

  function refresh() {
    setHealth({ status: 'checking' });
    setRequestId((previous) => previous + 1);
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-3 sm:gap-5">
        <article className="rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-6">
          <p className="text-xs font-medium text-muted sm:text-sm">Services</p>

          <p className="mt-3 text-3xl font-bold text-heading">1</p>
        </article>

        <article className="rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-6">
          <p className="text-xs font-medium text-muted sm:text-sm">Operational</p>

          <p className="mt-3 text-3xl font-bold text-success">{isOperational ? 1 : 0}</p>
        </article>

        <article className="rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-6">
          <p className="text-xs font-medium text-muted sm:text-sm">Unavailable</p>

          <p className="mt-3 text-3xl font-bold text-danger">{isUnavailable ? 1 : 0}</p>
        </article>
      </div>

      <section
        aria-label="Identity service status"
        className="rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-7"
      >
        <div className="flex flex-wrap items-center gap-4">
          <span className="rounded-xl bg-primary-soft p-3 text-primary">
            <Server size={26} />
          </span>

          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold text-heading">Identity Service</h2>

            <p className="mt-1 text-sm text-muted">Authentication & account management</p>
          </div>

          <span
            role="status"
            className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold ${statusClass}`}
          >
            {isChecking ? (
              <Activity size={15} />
            ) : isOperational ? (
              <CheckCircle2 size={15} />
            ) : (
              <AlertCircle size={15} />
            )}

            {statusLabel}
          </span>
        </div>

        <dl className="mt-6 divide-y divide-line border-y border-line">
          <div className="flex justify-between gap-4 py-4">
            <dt className="text-sm text-muted">Connectivity</dt>

            <dd className="text-sm font-medium text-heading">
              {isChecking ? 'Checking...' : isOperational ? 'Connected' : 'Connection failed'}
            </dd>
          </div>

          <div className="flex justify-between gap-4 py-4">
            <dt className="text-sm text-muted">Response time</dt>

            <dd className="text-sm font-medium text-heading tabular-nums">
              {'latencyMs' in health ? `${health.latencyMs} ms` : '—'}
            </dd>
          </div>

          <div className="flex justify-between gap-4 py-4">
            <dt className="text-sm text-muted">Uptime</dt>

            <dd className="text-sm font-medium text-heading tabular-nums">
              {health.status === 'operational' ? `${health.uptimeSeconds} seconds` : '—'}
            </dd>
          </div>

          <div className="flex justify-between gap-4 py-4">
            <dt className="text-sm text-muted">Last checked</dt>

            <dd className="text-right text-sm font-medium text-heading">
              {'checkedAt' in health ? new Date(health.checkedAt).toLocaleTimeString() : '—'}
            </dd>
          </div>

          {health.status === 'unavailable' && (
            <div className="flex flex-wrap justify-between gap-4 py-4">
              <dt className="text-sm text-muted">Failure reason</dt>

              <dd className="text-sm font-medium text-danger">{health.reason}</dd>
            </div>
          )}
        </dl>

        {health.status === 'request-failed' && (
          <p role="alert" className="mt-4 text-sm text-danger">
            Unable to contact the diagnostic endpoint.
          </p>
        )}

        <button
          type="button"
          onClick={refresh}
          disabled={isChecking}
          className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface px-4 py-3 text-sm font-semibold text-heading transition-colors hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw size={16} className={isChecking ? 'motion-safe:animate-spin' : ''} />

          {isChecking ? 'Checking service...' : 'Refresh status'}
        </button>
      </section>
    </div>
  );
}
