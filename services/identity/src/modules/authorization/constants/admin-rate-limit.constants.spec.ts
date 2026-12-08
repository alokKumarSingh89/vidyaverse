import { describe, expect, it } from 'vitest';

import { ADMIN_RATE_LIMIT_POLICY } from './admin-rate-limit.constants.js';

describe('Administrative rate-limit policies', () => {
  const policies = Object.values(ADMIN_RATE_LIMIT_POLICY);

  it('defines six administrative policies', () => {
    expect(policies).toHaveLength(6);
  });

  it('uses unique policy names', () => {
    expect(new Set(policies.map((policy) => policy.name)).size).toBe(
      policies.length,
    );
  });

  it.each(policies)('defines valid limits for $name', (policy) => {
    expect(Number.isSafeInteger(policy.limit)).toBe(true);

    expect(policy.limit).toBeGreaterThan(0);

    expect(Number.isSafeInteger(policy.windowMs)).toBe(true);

    expect(policy.windowMs).toBeGreaterThan(0);
  });

  it('uses stricter limits for mutations', () => {
    expect(ADMIN_RATE_LIMIT_POLICY.ROLE_ASSIGN.limit).toBeLessThan(
      ADMIN_RATE_LIMIT_POLICY.ROLE_READ.limit,
    );

    expect(ADMIN_RATE_LIMIT_POLICY.ROLE_REVOKE.limit).toBeLessThan(
      ADMIN_RATE_LIMIT_POLICY.ROLE_READ.limit,
    );
  });
});

describe('Step-up administrative rate-limit policies', () => {
  it('defines dedicated step-up creation policy', () => {
    expect(ADMIN_RATE_LIMIT_POLICY.STEP_UP_CREATE).toEqual({
      name: 'admin-step-up-create',
      limit: 5,
      windowMs: 60_000,
    });
  });

  it('defines dedicated step-up verification policy', () => {
    expect(ADMIN_RATE_LIMIT_POLICY.STEP_UP_VERIFY).toEqual({
      name: 'admin-step-up-verify',
      limit: 10,
      windowMs: 60_000,
    });
  });

  it('uses independent rate-limit namespaces', () => {
    const names = Object.values(ADMIN_RATE_LIMIT_POLICY).map(
      (policy) => policy.name,
    );

    expect(new Set(names).size).toBe(names.length);
  });
});
