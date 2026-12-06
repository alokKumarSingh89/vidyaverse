import { afterEach, describe, expect, it, vi } from 'vitest';

import { InvalidAccessTokenError } from '../errors/invalid-access-token.error.js';

import { RemoteTokenVerifierService } from './remote-token-verifier.service.js';

const OPTIONS = {
  issuer: 'urn:vidyaverse:identity:test',

  audience: 'vidyaverse-api',

  jwksUrl: 'https://identity.example.test/.well-known/jwks.json',
};

describe('RemoteTokenVerifierService', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('accepts a configured HTTPS endpoint', () => {
    expect(() => new RemoteTokenVerifierService(OPTIONS)).not.toThrow();
  });

  it.each([
    'http://identity.example.test/.well-known/jwks.json',

    'file:///tmp/.well-known/jwks.json',

    'https://user:password@example.test/.well-known/jwks.json',

    'https://example.test/.well-known/jwks.json?key=1',

    'https://example.test/.well-known/jwks.json#fragment',

    'https://example.test/unexpected',

    'invalid-url',
  ])('rejects invalid endpoint %s', (jwksUrl) => {
    expect(
      () =>
        new RemoteTokenVerifierService({
          ...OPTIONS,
          jwksUrl,
        }),
    ).toThrow();
  });

  it('allows explicit loopback HTTP in tests', () => {
    vi.stubEnv('NODE_ENV', 'test');

    expect(
      () =>
        new RemoteTokenVerifierService({
          ...OPTIONS,

          jwksUrl: 'http://127.0.0.1:3001/.well-known/jwks.json',

          allowInsecureLoopback: true,
        }),
    ).not.toThrow();
  });

  it('rejects loopback HTTP without explicit permission', () => {
    vi.stubEnv('NODE_ENV', 'test');

    expect(
      () =>
        new RemoteTokenVerifierService({
          ...OPTIONS,

          jwksUrl: 'http://127.0.0.1:3001/.well-known/jwks.json',
        }),
    ).toThrow('JWKS endpoint must use HTTPS');
  });

  it('rejects insecure remote hosts even with loopback permission', () => {
    vi.stubEnv('NODE_ENV', 'test');

    expect(
      () =>
        new RemoteTokenVerifierService({
          ...OPTIONS,

          jwksUrl: 'http://identity.example.test/.well-known/jwks.json',

          allowInsecureLoopback: true,
        }),
    ).toThrow();
  });

  it('rejects insecure loopback in production', () => {
    vi.stubEnv('NODE_ENV', 'production');

    expect(
      () =>
        new RemoteTokenVerifierService({
          ...OPTIONS,

          jwksUrl: 'http://127.0.0.1:3001/.well-known/jwks.json',

          allowInsecureLoopback: true,
        }),
    ).toThrow();
  });

  it.each([
    '',
    'invalid-token',
    'one.two',
    'one.two.three.four',
    'a'.repeat(8193),
  ])('rejects malformed tokens before retrieval', async (token) => {
    const service = new RemoteTokenVerifierService(OPTIONS);

    await expect(service.verify(token)).rejects.toThrow(
      InvalidAccessTokenError,
    );
  });
});
