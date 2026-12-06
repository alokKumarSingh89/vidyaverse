import 'server-only';

import { performance } from 'node:perf_hooks';

import { parseLiveness, parseReadiness, unknownHealth } from './identity-health.parser';

import type { IdentitySystemHealth, ComponentHealth, SystemStatus } from './identity-health.types';

interface HealthHttpResult {
  statusCode: number;
  body: unknown;
  latencyMs: number;
}

function getConfiguration() {
  const baseUrl = process.env.IDENTITY_SERVICE_URL;

  const timeoutMs = Number(process.env.IDENTITY_SERVICE_TIMEOUT_MS ?? 8000);

  if (!baseUrl) {
    throw new Error('Identity service URL is not configured');
  }

  const url = new URL(baseUrl);

  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  ) {
    throw new Error('Invalid identity service URL');
  }

  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 30000) {
    throw new Error('Invalid identity service timeout');
  }

  return {
    baseUrl: url.origin,
    timeoutMs,
  };
}

async function requestHealth(path: 'live' | 'ready'): Promise<HealthHttpResult | null> {
  const startedAt = performance.now();

  try {
    const { baseUrl, timeoutMs } = getConfiguration();

    const response = await fetch(`${baseUrl}/api/v1/health/${path}`, {
      method: 'GET',
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        Accept: 'application/json',
      },
    });

    const body: unknown = await response.json();

    return {
      statusCode: response.status,
      body,
      latencyMs: Math.round(performance.now() - startedAt),
    };
  } catch {
    return null;
  }
}

export async function getIdentitySystemHealth(): Promise<IdentitySystemHealth> {
  const [live, ready] = await Promise.all([requestHealth('live'), requestHealth('ready')]);

  const application: ComponentHealth = {
    status: live?.statusCode === 200 && parseLiveness(live.body) ? 'operational' : 'unavailable',

    latencyMs: live?.latencyMs ?? null,
  };

  const dependencies =
    ready && [200, 503].includes(ready.statusCode)
      ? parseReadiness(ready.body)
      : {
          database: unknownHealth(),
          redis: unknownHealth(),
        };

  let status: SystemStatus = 'degraded';

  if (application.status !== 'operational') {
    status = 'unavailable';
  } else if (
    ready?.statusCode === 200 &&
    dependencies.database.status === 'operational' &&
    dependencies.redis.status === 'operational'
  ) {
    status = 'operational';
  }

  return {
    status,
    service: 'identity',
    checkedAt: new Date().toISOString(),
    components: {
      application,
      ...dependencies,
    },
  };
}
