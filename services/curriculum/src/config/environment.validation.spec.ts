import { describe, expect, it } from 'vitest';

import { environmentValidationSchema } from './environment.validation.js';

describe('Curriculum environment validation', () => {
  it('provides safe development defaults', () => {
    const result = environmentValidationSchema.validate({});

    expect(result.error).toBeUndefined();

    expect(result.value).toMatchObject({
      NODE_ENV: 'development',
      PORT: 3002,
      HOST: '127.0.0.1',
      SERVICE_NAME: 'curriculum',
      API_PREFIX: 'api/v1',
    });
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
  ])('rejects invalid configuration %j', (input) => {
    const result = environmentValidationSchema.validate(input);

    expect(result.error).toBeDefined();
  });

  it('converts environment port strings to numbers', () => {
    const result = environmentValidationSchema.validate({
      PORT: '3002',
    });

    expect(result.error).toBeUndefined();
    expect(result.value.PORT).toBe(3002);
  });
});
