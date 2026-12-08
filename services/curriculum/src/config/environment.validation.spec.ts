import { describe, expect, it } from 'vitest';

import { environmentValidationSchema } from './environment.validation.js';

describe('Curriculum environment validation', () => {
  const valid = {
    DATABASE_URL: 'postgresql://test:test@localhost:5434/curriculum_test_db',
  };

  it('provides safe development defaults', () => {
    const result = environmentValidationSchema.validate(valid);

    expect(result.error).toBeUndefined();

    expect(result.value).toMatchObject({
      NODE_ENV: 'development',
      PORT: 3002,
      HOST: '127.0.0.1',
      SERVICE_NAME: 'curriculum',
      API_PREFIX: 'api/v1',
      DATABASE_POOL_MAX: 10,
      DATABASE_CONNECTION_TIMEOUT_MS: 5000,
      DATABASE_IDLE_TIMEOUT_MS: 30000,
      DATABASE_QUERY_TIMEOUT_MS: 5000,
    });
  });

  it('requires a database URL', () => {
    expect(environmentValidationSchema.validate({}).error).toBeDefined();
  });

  it.each([
    { NODE_ENV: 'invalid' },
    { PORT: 0 },
    { PORT: -1 },
    { PORT: 65536 },
    { PORT: 1.5 },
    { PORT: 'invalid' },
    { SERVICE_NAME: 'identity' },
    { API_PREFIX: '/api/v1' },
    { API_PREFIX: 'api//v1' },
    { HOST: 'invalid-host' },
    { DATABASE_URL: 'invalid' },
    { DATABASE_URL: 'https://example.com' },
    { DATABASE_URL: '' },
    { DATABASE_POOL_MAX: 0 },
    { DATABASE_POOL_MAX: 51 },
    { DATABASE_CONNECTION_TIMEOUT_MS: 0 },
    { DATABASE_IDLE_TIMEOUT_MS: 0 },
    { DATABASE_QUERY_TIMEOUT_MS: 0 },
  ])('rejects invalid configuration %j', (input) => {
    const result = environmentValidationSchema.validate({
      ...valid,
      ...input,
    });

    expect(result.error).toBeDefined();
  });

  it('converts environment numeric strings', () => {
    const result = environmentValidationSchema.validate({
      ...valid,
      PORT: '3002',
      DATABASE_POOL_MAX: '5',
    });

    expect(result.error).toBeUndefined();

    expect(result.value.PORT).toBe(3002);
    expect(result.value.DATABASE_POOL_MAX).toBe(5);
  });
});
