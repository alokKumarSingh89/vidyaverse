import type { ComponentHealth } from './identity-health.types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function unknownHealth(): ComponentHealth {
  return {
    status: 'unknown',
    latencyMs: null,
  };
}

export function parseDependencyHealth(value: unknown): ComponentHealth {
  if (!isRecord(value)) {
    return unknownHealth();
  }

  const { status, latencyMs } = value;

  if (status !== 'up' && status !== 'down') {
    return unknownHealth();
  }

  if (typeof latencyMs !== 'number' || !Number.isFinite(latencyMs) || latencyMs < 0) {
    return unknownHealth();
  }

  return {
    status: status === 'up' ? 'operational' : 'unavailable',
    latencyMs,
  };
}

export function parseReadiness(value: unknown) {
  if (!isRecord(value) || value.service !== 'identity' || !isRecord(value.checks)) {
    return {
      database: unknownHealth(),
      redis: unknownHealth(),
    };
  }

  return {
    database: parseDependencyHealth(value.checks.database),
    redis: parseDependencyHealth(value.checks.redis),
  };
}

export function parseLiveness(value: unknown): boolean {
  return isRecord(value) && value.service === 'identity' && value.status === 'ok';
}
