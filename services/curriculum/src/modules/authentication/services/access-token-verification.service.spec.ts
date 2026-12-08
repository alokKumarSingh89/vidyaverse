import { randomUUID } from 'node:crypto';

import { ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';

import { exportJWK, generateKeyPair, SignJWT, type JWTPayload } from 'jose';

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { AccessTokenVerificationService } from './access-token-verification.service.js';

import type { IdentityAuthenticationOptions } from '../types/access-token.types.js';

const options: IdentityAuthenticationOptions = {
  issuer: 'urn:vidyaverse:identity:test',
  audience: 'vidyaverse-api',
  identityBaseUrl: 'https://identity.example.com',
  accessTokenTtlSeconds: 300,
  allowInsecureLoopback: false,
};

const keyId = 'identity-test-key';

const userId = randomUUID();

const sessionId = randomUUID();

const tokenId = randomUUID();

describe('AccessTokenVerificationService', () => {
  let signingKeys: Awaited<ReturnType<typeof generateKeyPair>>;

  let untrustedKeys: Awaited<ReturnType<typeof generateKeyPair>>;

  let publicJwk: Awaited<ReturnType<typeof exportJWK>>;

  let service: AccessTokenVerificationService;

  const fetchMock = vi.fn<typeof fetch>();

  beforeAll(async () => {
    signingKeys = await generateKeyPair('RS256', {
      extractable: true,
      modulusLength: 2048,
    });

    untrustedKeys = await generateKeyPair('RS256', {
      modulusLength: 2048,
    });

    publicJwk = {
      ...(await exportJWK(signingKeys.publicKey)),
      kid: keyId,
      alg: 'RS256',
      use: 'sig',
    };
  });

  beforeEach(() => {
    fetchMock.mockReset();

    fetchMock.mockImplementation(async () =>
      Response.json({
        keys: [publicJwk],
      }),
    );

    vi.stubGlobal('fetch', fetchMock);

    service = new AccessTokenVerificationService(options);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  async function createToken(overrides: JWTPayload = {}, useUntrustedKey = false): Promise<string> {
    const now = Math.floor(Date.now() / 1000);

    const payload: JWTPayload = {
      sub: userId,
      sid: sessionId,
      jti: tokenId,
      iss: options.issuer,
      aud: options.audience,
      iat: now,
      exp: now + 300,
      ...overrides,
    };

    return new SignJWT(payload)
      .setProtectedHeader({
        alg: 'RS256',
        kid: keyId,
        typ: 'at+jwt',
      })
      .sign(useUntrustedKey ? untrustedKeys.privateKey : signingKeys.privateKey);
  }

  it('verifies a genuine RS256 access token', async () => {
    const token = await createToken();

    const result = await service.verify(token);

    expect(result).toMatchObject({
      userId,
      sessionId,
      tokenId,
    });

    expect(result.expiresAt - result.issuedAt).toBe(300);

    expect(Object.isFrozen(result)).toBe(true);
  });

  it('retrieves signing keys from the configured JWKS endpoint', async () => {
    const token = await createToken();

    await service.verify(token);

    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url] = fetchMock.mock.calls[0]!;

    expect(String(url)).toBe('https://identity.example.com/.well-known/jwks.json');
  });

  it('rejects a token signed by an untrusted RSA key', async () => {
    const token = await createToken({}, true);

    await expect(service.verify(token)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects an expired token', async () => {
    const now = Math.floor(Date.now() / 1000);

    const token = await createToken({
      iat: now - 400,
      exp: now - 100,
    });

    await expect(service.verify(token)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects an incorrect issuer', async () => {
    const token = await createToken({
      iss: 'urn:untrusted:identity',
    });

    await expect(service.verify(token)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects an incorrect audience', async () => {
    const token = await createToken({
      aud: 'untrusted-api',
    });

    await expect(service.verify(token)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects an excessive token lifetime', async () => {
    const now = Math.floor(Date.now() / 1000);

    const token = await createToken({
      iat: now,
      exp: now + 3600,
    });

    await expect(service.verify(token)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a token issued too far in the future', async () => {
    const now = Math.floor(Date.now() / 1000);

    const token = await createToken({
      iat: now + 60,
      exp: now + 360,
    });

    await expect(service.verify(token)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a token without a session identifier', async () => {
    const token = await createToken({
      sid: undefined,
    });

    await expect(service.verify(token)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a malformed user identifier', async () => {
    const token = await createToken({
      sub: 'invalid-user-id',
    });

    await expect(service.verify(token)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects an HS256 token before requesting JWKS', async () => {
    const now = Math.floor(Date.now() / 1000);

    const secret = new Uint8Array(32).fill(7);

    const token = await new SignJWT({
      sub: userId,
      sid: sessionId,
      jti: tokenId,
      iss: options.issuer,
      aud: options.audience,
      iat: now,
      exp: now + 300,
    })
      .setProtectedHeader({
        alg: 'HS256',
        kid: keyId,
        typ: 'at+jwt',
      })
      .sign(secret);

    await expect(service.verify(token)).rejects.toBeInstanceOf(UnauthorizedException);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(['', 'invalid-token', 'abc.def.ghi', 'a'.repeat(8193)])(
    'rejects malformed or oversized tokens',
    async (token) => {
      await expect(service.verify(token)).rejects.toBeInstanceOf(UnauthorizedException);

      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it('fails closed when the JWKS endpoint is unavailable', async () => {
    fetchMock.mockRejectedValue(new TypeError('Connection unavailable'));

    const token = await createToken();

    await expect(service.verify(token)).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
