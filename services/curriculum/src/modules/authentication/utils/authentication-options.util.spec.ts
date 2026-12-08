import type { ConfigService } from '@nestjs/config';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { readAuthenticationOptions } from './authentication-options.util.js';

function createConfig(values: Record<string, unknown>): ConfigService {
  return {
    get: vi.fn((key: string, defaultValue?: unknown) => values[key] ?? defaultValue),

    getOrThrow: vi.fn((key: string) => {
      const value = values[key];

      if (value === undefined) {
        throw new Error(`Missing configuration: ${key}`);
      }

      return value;
    }),
  } as unknown as ConfigService;
}

const productionConfig = {
  NODE_ENV: 'production',

  JWT_ISSUER: 'urn:vidyaverse:identity:production',

  JWT_AUDIENCE: 'vidyaverse-api',

  IDENTITY_BASE_URL: 'https://identity.example.com',
};

describe('readAuthenticationOptions', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe('development configuration', () => {
    it('uses safe development defaults', () => {
      vi.stubEnv('NODE_ENV', 'development');

      const config = createConfig({
        NODE_ENV: 'development',
      });

      expect(readAuthenticationOptions(config)).toEqual({
        issuer: 'urn:vidyaverse:identity:development',

        audience: 'vidyaverse-api',

        identityBaseUrl: 'http://127.0.0.1:3001',

        accessTokenTtlSeconds: 300,

        allowInsecureLoopback: true,
      });
    });

    it('supports an explicitly configured issuer', () => {
      vi.stubEnv('NODE_ENV', 'development');

      const config = createConfig({
        NODE_ENV: 'development',

        JWT_ISSUER: 'urn:custom:identity',
      });

      expect(readAuthenticationOptions(config).issuer).toBe('urn:custom:identity');
    });

    it('supports an explicitly configured audience', () => {
      vi.stubEnv('NODE_ENV', 'development');

      const config = createConfig({
        NODE_ENV: 'development',

        JWT_AUDIENCE: 'custom-api',
      });

      expect(readAuthenticationOptions(config).audience).toBe('custom-api');
    });

    it('supports a custom loopback port', () => {
      vi.stubEnv('NODE_ENV', 'development');

      const config = createConfig({
        NODE_ENV: 'development',

        IDENTITY_BASE_URL: 'http://127.0.0.1:3101',
      });

      expect(readAuthenticationOptions(config).identityBaseUrl).toBe('http://127.0.0.1:3101');
    });

    it('rejects insecure non-loopback endpoints', () => {
      vi.stubEnv('NODE_ENV', 'development');

      const config = createConfig({
        NODE_ENV: 'development',

        IDENTITY_BASE_URL: 'http://identity.example.com',
      });

      expect(() => readAuthenticationOptions(config)).toThrow('Identity endpoint must use HTTPS');
    });
  });

  describe('test configuration', () => {
    it('uses an isolated test issuer', () => {
      vi.stubEnv('NODE_ENV', 'test');

      const config = createConfig({
        NODE_ENV: 'test',
      });

      const options = readAuthenticationOptions(config);

      expect(options.issuer).toBe('urn:vidyaverse:identity:test');

      expect(options.audience).toBe('vidyaverse-api');
    });

    it('supports a dedicated test Identity endpoint', () => {
      vi.stubEnv('NODE_ENV', 'test');

      const config = createConfig({
        NODE_ENV: 'test',

        IDENTITY_BASE_URL: 'http://127.0.0.1:3101',
      });

      expect(readAuthenticationOptions(config).identityBaseUrl).toBe('http://127.0.0.1:3101');
    });
  });

  describe('production configuration', () => {
    it('requires explicit production settings', () => {
      vi.stubEnv('NODE_ENV', 'production');

      const config = createConfig(productionConfig);

      expect(readAuthenticationOptions(config)).toEqual({
        issuer: 'urn:vidyaverse:identity:production',

        audience: 'vidyaverse-api',

        identityBaseUrl: 'https://identity.example.com',

        accessTokenTtlSeconds: 300,

        allowInsecureLoopback: false,
      });
    });

    it.each(['JWT_ISSUER', 'JWT_AUDIENCE', 'IDENTITY_BASE_URL'])(
      'rejects missing production setting %s',
      (key) => {
        vi.stubEnv('NODE_ENV', 'production');

        const config = createConfig({
          ...productionConfig,

          [key]: undefined,
        });

        expect(() => readAuthenticationOptions(config)).toThrow(`Missing configuration: ${key}`);
      },
    );

    it.each(['http://identity.example.com', 'http://localhost:3001', 'http://127.0.0.1:3001'])(
      'rejects insecure production URL %s',
      (url) => {
        vi.stubEnv('NODE_ENV', 'production');

        const config = createConfig({
          ...productionConfig,

          IDENTITY_BASE_URL: url,
        });

        expect(() => readAuthenticationOptions(config)).toThrow('Identity endpoint must use HTTPS');
      },
    );

    it.each([
      'https://identity.example.com/api',

      'https://identity.example.com?debug=true',

      'https://identity.example.com#fragment',

      'https://user:password@identity.example.com',
    ])('rejects unsafe endpoint configuration %s', (url) => {
      vi.stubEnv('NODE_ENV', 'production');

      const config = createConfig({
        ...productionConfig,

        IDENTITY_BASE_URL: url,
      });

      expect(() => readAuthenticationOptions(config)).toThrow('Invalid Identity base URL');
    });

    it.each(['', '   ', 'a'.repeat(513)])('rejects an invalid issuer', (issuer) => {
      vi.stubEnv('NODE_ENV', 'production');

      const config = createConfig({
        ...productionConfig,

        JWT_ISSUER: issuer,
      });

      expect(() => readAuthenticationOptions(config)).toThrow(
        'Invalid Identity token configuration',
      );
    });

    it.each(['', '   ', 'a'.repeat(129)])('rejects an invalid audience', (audience) => {
      vi.stubEnv('NODE_ENV', 'production');

      const config = createConfig({
        ...productionConfig,

        JWT_AUDIENCE: audience,
      });

      expect(() => readAuthenticationOptions(config)).toThrow(
        'Invalid Identity token configuration',
      );
    });
  });

  it('returns immutable authentication options', () => {
    vi.stubEnv('NODE_ENV', 'production');

    const config = createConfig(productionConfig);

    expect(Object.isFrozen(readAuthenticationOptions(config))).toBe(true);
  });

  it('does not allow environment variables to extend token lifetime', () => {
    vi.stubEnv('NODE_ENV', 'production');

    const config = createConfig({
      ...productionConfig,

      JWT_ACCESS_TOKEN_TTL_SECONDS: 86400,
    });

    expect(readAuthenticationOptions(config).accessTokenTtlSeconds).toBe(300);
  });

  it('rejects missing environment configuration', () => {
    const config = createConfig({});

    expect(() => readAuthenticationOptions(config)).toThrow('Missing configuration: NODE_ENV');
  });
});
