import { describe, expect, it } from 'vitest';

import { validateEnvironment } from './env.validation.js';

const validConfig = {
  DATABASE_URL: 'postgresql://test:test@localhost:5434/identity_test_db',
};

describe('validateEnvironment', () => {
  it('provides default pool configuration', () => {
    const result = validateEnvironment(validConfig);

    expect(result).toMatchObject({
      PORT: 3001,

      DATABASE_POOL_MAX: 10,

      DATABASE_POOL_IDLE_TIMEOUT_MS: 30000,

      DATABASE_CONNECTION_TIMEOUT_MS: 5000,

      DATABASE_QUERY_TIMEOUT_MS: 2000,
    });
  });

  it('converts numeric strings into numbers', () => {
    const result = validateEnvironment({
      ...validConfig,

      DATABASE_POOL_MAX: '15',
    });

    expect(result.DATABASE_POOL_MAX).toBe(15);
  });

  it('rejects a missing database URL', () => {
    expect(() => validateEnvironment({})).toThrow('DATABASE_URL is required');
  });

  it('rejects unsupported database protocols', () => {
    expect(() =>
      validateEnvironment({
        DATABASE_URL: 'https://example.com/database',
      }),
    ).toThrow();
  });

  it('rejects an invalid pool size', () => {
    expect(() =>
      validateEnvironment({
        ...validConfig,

        DATABASE_POOL_MAX: '0',
      }),
    ).toThrow('DATABASE_POOL_MAX');
  });

  it('rejects a non-numeric timeout', () => {
    expect(() =>
      validateEnvironment({
        ...validConfig,

        DATABASE_QUERY_TIMEOUT_MS: 'invalid',
      }),
    ).toThrow('DATABASE_QUERY_TIMEOUT_MS');
  });
});
