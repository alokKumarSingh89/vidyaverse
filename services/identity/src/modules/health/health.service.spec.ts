import { describe, expect, it } from 'vitest';

import { HealthService } from './health.service.js';

describe('HealthService', () => {
  const service = new HealthService();

  it('should report the identity service as live', () => {
    const result = service.getLiveness();

    expect(result.status).toBe('ok');
    expect(result.service).toBe('identity');
  });

  it('should return a valid ISO timestamp', () => {
    const result = service.getLiveness();

    expect(new Date(result.timestamp).toISOString()).toBe(result.timestamp);
  });

  it('should return a non-negative integer uptime', () => {
    const result = service.getLiveness();

    expect(Number.isInteger(result.uptimeSeconds)).toBe(true);
    expect(result.uptimeSeconds).toBeGreaterThanOrEqual(0);
  });
});
