import { describe, expect, it } from 'vitest';

import { HealthService } from './health.service.js';

describe('HealthService', () => {
  const service = new HealthService();

  it('returns successful liveness status', () => {
    expect(service.liveness().status).toBe('ok');
  });

  it('identifies the curriculum service', () => {
    expect(service.liveness().service).toBe('curriculum');
  });

  it('returns a valid ISO timestamp', () => {
    const timestamp = service.liveness().timestamp;

    expect(new Date(timestamp).toISOString()).toBe(timestamp);
  });

  it('returns only approved health fields', () => {
    expect(Object.keys(service.liveness()).sort()).toEqual(['service', 'status', 'timestamp']);
  });
});
