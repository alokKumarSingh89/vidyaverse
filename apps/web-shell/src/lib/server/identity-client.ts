import 'server-only';

export type ComponentHealth = {
  status: 'operational' | 'unavailable' | 'unknown';
  latencyMs: number | null;
};

export interface SystemHealthResult {
  service: 'identity';

  status: 'operational' | 'degraded' | 'unavailable';

  checkedAt: string;

  components: {
    application: ComponentHealth;
    database: ComponentHealth;
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

async function requestHealth(
  path: string,
  timeoutMs: number,
): Promise<{
  status: number;
  data: unknown;
  latencyMs: number;
} | null> {
  const startedAt = performance.now();

  try {
    const baseUrl = process.env.IDENTITY_SERVICE_URL;

    if (!baseUrl) {
      return null;
    }

    const url = new URL(path, baseUrl);

    if (!['http:', 'https:'].includes(url.protocol)) {
      return null;
    }

    const response = await fetch(url, {
      method: 'GET',

      cache: 'no-store',

      redirect: 'error',

      signal: AbortSignal.timeout(timeoutMs),

      headers: {
        Accept: 'application/json',
      },
    });

    const data: unknown = await response.json();

    return {
      status: response.status,
      data,
      latencyMs: Math.round(performance.now() - startedAt),
    };
  } catch {
    return null;
  }
}

export async function getIdentityHealth(): Promise<SystemHealthResult> {
  const configuredTimeout = Number(process.env.IDENTITY_SERVICE_TIMEOUT_MS ?? 8000);

  const timeoutMs =
    Number.isInteger(configuredTimeout) && configuredTimeout >= 100 && configuredTimeout <= 30000
      ? configuredTimeout
      : 8000;

  const [liveness, readiness] = await Promise.all([
    requestHealth('/api/v1/health/live', timeoutMs),

    requestHealth('/api/v1/health/ready', timeoutMs),
  ]);

  const application: ComponentHealth = {
    status: 'unavailable',
    latencyMs: liveness?.latencyMs ?? null,
  };

  const database: ComponentHealth = {
    status: 'unknown',
    latencyMs: null,
  };

  if (
    liveness?.status === 200 &&
    isRecord(liveness.data) &&
    liveness.data.status === 'ok' &&
    liveness.data.service === 'identity'
  ) {
    application.status = 'operational';
  }

  if (
    readiness &&
    isRecord(readiness.data) &&
    readiness.data.service === 'identity' &&
    isRecord(readiness.data.checks) &&
    isRecord(readiness.data.checks.database)
  ) {
    const check = readiness.data.checks.database;

    if (readiness.status === 200 && readiness.data.status === 'ok' && check.status === 'up') {
      database.status = 'operational';
    } else if (
      readiness.status === 503 &&
      readiness.data.status === 'unavailable' &&
      check.status === 'down'
    ) {
      database.status = 'unavailable';
    }

    if (
      database.status !== 'unknown' &&
      typeof check.latencyMs === 'number' &&
      Number.isFinite(check.latencyMs) &&
      check.latencyMs >= 0
    ) {
      database.latencyMs = check.latencyMs;
    }
  }

  const status =
    application.status !== 'operational'
      ? 'unavailable'
      : database.status === 'operational'
        ? 'operational'
        : 'degraded';

  return {
    service: 'identity',

    status,

    checkedAt: new Date().toISOString(),

    components: {
      application,
      database,
    },
  };
}
