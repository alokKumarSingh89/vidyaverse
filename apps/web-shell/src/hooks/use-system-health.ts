'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import type { IdentitySystemHealth } from '@/lib/server/identity-health.types';

const POLLING_INTERVAL_MS = 15_000;
const REQUEST_TIMEOUT_MS = 12_000;

interface SystemHealthState {
  data: IdentitySystemHealth | null;
  loading: boolean;
  error: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isSystemHealth(value: unknown): value is IdentitySystemHealth {
  if (!isRecord(value)) {
    return false;
  }

  if (
    value.service !== 'identity' ||
    typeof value.status !== 'string' ||
    !['operational', 'degraded', 'unavailable'].includes(value.status) ||
    typeof value.checkedAt !== 'string' ||
    !Number.isFinite(Date.parse(value.checkedAt))
  ) {
    return false;
  }

  const components = value.components;

  if (!isRecord(components)) {
    return false;
  }

  return ['application', 'database', 'redis'].every((key) => {
    const component = components[key];

    if (!isRecord(component)) {
      return false;
    }

    const { status, latencyMs } = component;

    return (
      typeof status === 'string' &&
      ['operational', 'unavailable', 'unknown'].includes(status) &&
      (latencyMs === null ||
        (typeof latencyMs === 'number' && Number.isFinite(latencyMs) && latencyMs >= 0))
    );
  });
}

export function useSystemHealth() {
  const [autoRefresh, setAutoRefresh] = useState(true);

  const [state, setState] = useState<SystemHealthState>({
    data: null,
    loading: true,
    error: null,
  });

  const activeRequest = useRef<AbortController | null>(null);

  const mounted = useRef(false);

  const fetchHealth = useCallback(async () => {
    if (!mounted.current || activeRequest.current) {
      return;
    }

    const controller = new AbortController();

    activeRequest.current = controller;

    try {
      const response = await fetch('/api/system/health', {
        cache: 'no-store',
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)]),
      });

      if (![200, 503].includes(response.status)) {
        throw new Error('Unexpected response');
      }

      const data: unknown = await response.json();

      if (!isSystemHealth(data)) {
        throw new Error('Invalid health response');
      }

      if (mounted.current && !controller.signal.aborted) {
        setState({
          data,
          loading: false,
          error: null,
        });
      }
    } catch {
      if (mounted.current && !controller.signal.aborted) {
        setState((previous) => ({
          ...previous,
          loading: false,
          error: 'Unable to refresh system health.',
        }));
      }
    } finally {
      if (activeRequest.current === controller) {
        activeRequest.current = null;
      }
    }
  }, []);

  const refresh = useCallback(async () => {
    if (!mounted.current || activeRequest.current) {
      return;
    }

    setState((previous) => ({
      ...previous,
      loading: true,
    }));

    await fetchHealth();
  }, [fetchHealth]);

  useEffect(() => {
    mounted.current = true;

    const timer = setTimeout(() => {
      void fetchHealth();
    }, 0);

    return () => {
      mounted.current = false;

      clearTimeout(timer);

      activeRequest.current?.abort();
      activeRequest.current = null;
    };
  }, [fetchHealth]);

  useEffect(() => {
    if (!autoRefresh) {
      return;
    }

    let stopped = false;

    let timer: ReturnType<typeof setTimeout>;

    const poll = async () => {
      if (stopped) {
        return;
      }

      await refresh();

      if (!stopped) {
        timer = setTimeout(poll, POLLING_INTERVAL_MS);
      }
    };

    timer = setTimeout(poll, POLLING_INTERVAL_MS);

    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [autoRefresh, refresh]);

  return {
    ...state,
    autoRefresh,
    setAutoRefresh,
    refresh,
  };
}
