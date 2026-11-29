import 'server-only';
export type IdentityHealthResult =
  | {
      service: 'identity';
      status: 'operational';
      latencyMs: number;
      checkedAt: string;
      uptimeSeconds: number;
    }
  | {
      service: 'identity';
      status: 'unavailable';
      latencyMs: number;
      checkedAt: string;
      reason:
        | 'CONFIGURATION_ERROR'
        | 'TIMEOUT'
        | 'CONNECTION_ERROR'
        | 'UPSTREAM_ERROR'
        | 'INVALID_RESPONSE';
    };

interface IdentityHealthResponse {
  status: 'ok';
  service: 'identity';
  timestamp: string;
  uptimeSeconds: number;
}

function isHealthResponse(value: unknown): value is IdentityHealthResponse {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const data = value as Record<string, unknown>;

  return (
    data.status === 'ok' &&
    data.service === 'identity' &&
    typeof data.timestamp === 'string' &&
    Number.isFinite(Date.parse(data.timestamp)) &&
    typeof data.uptimeSeconds === 'number' &&
    Number.isInteger(data.uptimeSeconds) &&
    data.uptimeSeconds >= 0
  );
}

export async function getIdentityHealth(): Promise<IdentityHealthResult> {
  const startedAt = performance.now();

  function unavailable(
    reason: Extract<IdentityHealthResult, { status: 'unavailable' }>['reason'],
  ): IdentityHealthResult {
    return {
      service: 'identity',
      status: 'unavailable',
      latencyMs: Math.round(performance.now() - startedAt),
      checkedAt: new Date().toISOString(),
      reason,
    };
  }

  const baseUrl = process.env.IDENTITY_SERVICE_URL;

  const timeoutMs = Number(process.env.IDENTITY_SERVICE_TIMEOUT_MS ?? 3000);

  if (!baseUrl || !Number.isInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 30000) {
    return unavailable('CONFIGURATION_ERROR');
  }

  let endpoint: URL;

  try {
    endpoint = new URL('/api/v1/health/live', baseUrl);

    if (!['http:', 'https:'].includes(endpoint.protocol)) {
      return unavailable('CONFIGURATION_ERROR');
    }
  } catch {
    return unavailable('CONFIGURATION_ERROR');
  }

  const signal = AbortSignal.timeout(timeoutMs);

  try {
    const response = await fetch(endpoint, {
      method: 'GET',
      cache: 'no-store',
      signal,
      redirect: 'error',
      headers: {
        Accept: 'application/json',
      },
    });

    if (!response.ok) {
      return unavailable('UPSTREAM_ERROR');
    }

    let data: unknown;

    try {
      data = await response.json();
    } catch {
      return unavailable(signal.aborted ? 'TIMEOUT' : 'INVALID_RESPONSE');
    }
    if (!isHealthResponse(data)) {
      return unavailable('INVALID_RESPONSE');
    }

    return {
      service: 'identity',
      status: 'operational',
      latencyMs: Math.round(performance.now() - startedAt),
      checkedAt: new Date().toISOString(),
      uptimeSeconds: data.uptimeSeconds,
    };
  } catch {
    return unavailable(signal.aborted ? 'TIMEOUT' : 'CONNECTION_ERROR');
  }
}
