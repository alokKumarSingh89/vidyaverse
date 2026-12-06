import { describe, expect, it } from 'vitest';

import { validateEnvironment } from './env.validation.js';

describe('JWT environment validation', () => {
  function createConfig(
    overrides: Record<string, unknown> = {},
  ): Record<string, unknown> {
    return {
      NODE_ENV: 'test',

      DATABASE_URL: 'postgresql://test:test@127.0.0.1:5434/identity_test_db',

      OUTBOX_ENCRYPTION_KEY: Buffer.alloc(32).toString('base64'),

      REGISTRATION_ENABLED: false,

      OUTBOX_WORKER_ENABLED: false,

      ...overrides,
    };
  }

  it('provides test JWT defaults', () => {
    const result = validateEnvironment(createConfig());

    expect(result.JWT_ISSUER).toBe('urn:vidyaverse:identity:test');

    expect(result.JWT_AUDIENCE).toBe('vidyaverse-api');
  });

  it('provides development JWT defaults', () => {
    const result = validateEnvironment(
      createConfig({
        NODE_ENV: 'development',
      }),
    );

    expect(result.JWT_ISSUER).toBe('urn:vidyaverse:identity:development');
  });

  it('accepts explicit JWT options', () => {
    const result = validateEnvironment(
      createConfig({
        JWT_ISSUER: 'https://identity.example.test',

        JWT_AUDIENCE: 'custom-api',
      }),
    );

    expect(result.JWT_ISSUER).toBe('https://identity.example.test');

    expect(result.JWT_AUDIENCE).toBe('custom-api');
  });

  it('rejects an empty issuer', () => {
    expect(() =>
      validateEnvironment(
        createConfig({
          JWT_ISSUER: '',
        }),
      ),
    ).toThrow();
  });

  it('rejects an empty audience', () => {
    expect(() =>
      validateEnvironment(
        createConfig({
          JWT_AUDIENCE: '',
        }),
      ),
    ).toThrow();
  });

  it('rejects an issuer containing whitespace', () => {
    expect(() =>
      validateEnvironment(
        createConfig({
          JWT_ISSUER: 'invalid issuer',
        }),
      ),
    ).toThrow();
  });

  it('rejects an audience containing whitespace', () => {
    expect(() =>
      validateEnvironment(
        createConfig({
          JWT_AUDIENCE: 'invalid audience',
        }),
      ),
    ).toThrow();
  });

  it('requires an explicit production issuer', () => {
    expect(() =>
      validateEnvironment(
        createConfig({
          NODE_ENV: 'production',

          JWT_AUDIENCE: 'vidyaverse-api',
        }),
      ),
    ).toThrow('JWT_ISSUER is required');
  });

  it('requires an explicit production audience', () => {
    expect(() =>
      validateEnvironment(
        createConfig({
          NODE_ENV: 'production',

          JWT_ISSUER: 'https://identity.example.test',
        }),
      ),
    ).toThrow('JWT_AUDIENCE is required');
  });

  it('accepts optional signing-key paths', () => {
    const result = validateEnvironment(
      createConfig({
        JWT_PRIVATE_KEY_PATH: '.secrets/jwt/private.pem',

        JWT_PUBLIC_KEY_PATH: '.secrets/jwt/public.pem',
      }),
    );

    expect(result.JWT_PRIVATE_KEY_PATH).toBe('.secrets/jwt/private.pem');

    expect(result.JWT_PUBLIC_KEY_PATH).toBe('.secrets/jwt/public.pem');
  });

  it('rejects empty signing-key paths', () => {
    expect(() =>
      validateEnvironment(
        createConfig({
          JWT_PRIVATE_KEY_PATH: '',
        }),
      ),
    ).toThrow('JWT_PRIVATE_KEY_PATH is required');
  });
});
