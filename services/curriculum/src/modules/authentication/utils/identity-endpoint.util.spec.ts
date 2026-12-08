import { afterEach, describe, expect, it, vi } from 'vitest';

import { resolveIdentityEndpoints } from './identity-endpoint.util.js';

import type { IdentityAuthenticationOptions } from '../types/access-token.types.js';

const options: IdentityAuthenticationOptions = {
  issuer: 'vidyaverse-identity',
  audience: 'vidyaverse',
  identityBaseUrl: 'https://identity.example.com',
  accessTokenTtlSeconds: 300,
  allowInsecureLoopback: false,
};

describe('resolveIdentityEndpoints', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('resolves trusted Identity endpoints', () => {
    const result = resolveIdentityEndpoints(options);

    expect(result.jwks.href).toBe('https://identity.example.com/.well-known/jwks.json');

    expect(result.authenticationContext.href).toBe(
      'https://identity.example.com/api/v1/users/me/authentication-context',
    );
  });

  it.each([
    'http://identity.example.com',
    'ftp://identity.example.com',
    'https://user:password@identity.example.com',
    'https://identity.example.com/other',
    'https://identity.example.com?redirect=other',
    'https://identity.example.com#fragment',
  ])('rejects invalid Identity URL %s', (identityBaseUrl) => {
    expect(() =>
      resolveIdentityEndpoints({
        ...options,
        identityBaseUrl,
      }),
    ).toThrow();
  });

  it('allows explicitly configured loopback HTTP in development', () => {
    vi.stubEnv('NODE_ENV', 'development');

    const result = resolveIdentityEndpoints({
      ...options,
      identityBaseUrl: 'http://127.0.0.1:3001',
      allowInsecureLoopback: true,
    });

    expect(result.jwks.protocol).toBe('http:');
  });

  it('rejects loopback HTTP in production', () => {
    vi.stubEnv('NODE_ENV', 'production');

    expect(() =>
      resolveIdentityEndpoints({
        ...options,
        identityBaseUrl: 'http://127.0.0.1:3001',
        allowInsecureLoopback: true,
      }),
    ).toThrow();
  });

  it('rejects insecure non-loopback endpoints in development', () => {
    vi.stubEnv('NODE_ENV', 'development');

    expect(() =>
      resolveIdentityEndpoints({
        ...options,
        identityBaseUrl: 'http://identity.example.com',
        allowInsecureLoopback: true,
      }),
    ).toThrow();
  });

  it.each([0, -1, 1.5, 3601, Infinity])(
    'rejects invalid token lifetime %s',
    (accessTokenTtlSeconds) => {
      expect(() =>
        resolveIdentityEndpoints({
          ...options,
          accessTokenTtlSeconds,
        }),
      ).toThrow();
    },
  );

  it('rejects an empty issuer', () => {
    expect(() =>
      resolveIdentityEndpoints({
        ...options,
        issuer: '',
      }),
    ).toThrow();
  });

  it('rejects an empty audience', () => {
    expect(() =>
      resolveIdentityEndpoints({
        ...options,
        audience: '',
      }),
    ).toThrow();
  });
});
