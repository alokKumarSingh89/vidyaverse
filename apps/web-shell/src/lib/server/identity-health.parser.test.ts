import { describe, expect, it } from 'vitest';

import { parseDependencyHealth, parseReadiness, parseLiveness } from './identity-health.parser';

describe('Identity health parser', () => {
  it('parses an operational dependency', () => {
    expect(
      parseDependencyHealth({
        status: 'up',
        latencyMs: 3,
      }),
    ).toEqual({
      status: 'operational',
      latencyMs: 3,
    });
  });

  it('parses an unavailable dependency', () => {
    expect(
      parseDependencyHealth({
        status: 'down',
        latencyMs: 1000,
      }),
    ).toEqual({
      status: 'unavailable',
      latencyMs: 1000,
    });
  });

  it.each([
    null,
    undefined,
    {},
    [],
    'up',
    { status: 'invalid', latencyMs: 2 },
    { status: 'up', latencyMs: -1 },
    { status: 'up', latencyMs: NaN },
    { status: 'up', latencyMs: Infinity },
    { status: 'up', latencyMs: '3' },
  ])('rejects invalid dependency data: %j', (value) => {
    expect(parseDependencyHealth(value)).toEqual({
      status: 'unknown',
      latencyMs: null,
    });
  });

  it('parses both dependencies', () => {
    const result = parseReadiness({
      service: 'identity',
      checks: {
        database: {
          status: 'up',
          latencyMs: 3,
        },
        redis: {
          status: 'down',
          latencyMs: 1000,
        },
      },
    });

    expect(result.database.status).toBe('operational');

    expect(result.redis.status).toBe('unavailable');
  });

  it('handles missing Redis information', () => {
    const result = parseReadiness({
      service: 'identity',
      checks: {
        database: {
          status: 'up',
          latencyMs: 3,
        },
      },
    });

    expect(result.database.status).toBe('operational');

    expect(result.redis.status).toBe('unknown');
  });

  it('rejects invalid readiness responses', () => {
    const result = parseReadiness(null);

    expect(result.database.status).toBe('unknown');
    expect(result.redis.status).toBe('unknown');
  });

  it('accepts valid liveness responses', () => {
    expect(
      parseLiveness({
        status: 'ok',
        service: 'identity',
      }),
    ).toBe(true);
  });

  it('rejects responses from another service', () => {
    expect(
      parseLiveness({
        status: 'ok',
        service: 'curriculum',
      }),
    ).toBe(false);
  });

  it('rejects malformed liveness responses', () => {
    expect(parseLiveness(null)).toBe(false);
  });
});
