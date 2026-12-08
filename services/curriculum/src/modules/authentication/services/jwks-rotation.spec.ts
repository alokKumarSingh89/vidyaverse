import { randomUUID } from 'node:crypto';

import { ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';

import { exportJWK, generateKeyPair, SignJWT, type JWK } from 'jose';

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { AccessTokenVerificationService } from './access-token-verification.service.js';

import { AUTHENTICATION_POLICY } from '../constants/authentication.constants.js';

const options = {
  issuer: 'urn:vidyaverse:identity:test',
  audience: 'vidyaverse-api',
  identityBaseUrl: 'https://identity.example.com',
  accessTokenTtlSeconds: 300,
  allowInsecureLoopback: false,
};

type KeyPair = Awaited<ReturnType<typeof generateKeyPair>>;

interface SigningKey {
  readonly id: string;
  readonly pair: KeyPair;
  readonly jwk: JWK;
}

async function createSigningKey(id: string): Promise<SigningKey> {
  const pair = await generateKeyPair('RS256', {
    extractable: true,
    modulusLength: 2048,
  });

  return {
    id,
    pair,
    jwk: {
      ...(await exportJWK(pair.publicKey)),
      kid: id,
      alg: 'RS256',
      use: 'sig',
    },
  };
}

async function signToken(key: SigningKey): Promise<string> {
  const now = Math.floor(Date.now() / 1000);

  return new SignJWT({
    sub: randomUUID(),
    sid: randomUUID(),
    jti: randomUUID(),
    iss: options.issuer,
    aud: options.audience,
    iat: now,
    exp: now + 300,
  })
    .setProtectedHeader({
      alg: 'RS256',
      kid: key.id,
      typ: 'at+jwt',
    })
    .sign(key.pair.privateKey);
}

describe('Remote JWKS caching and rotation', () => {
  let oldKey: SigningKey;

  let newKey: SigningKey;

  let unknownKey: SigningKey;

  let publishedKeys: JWK[];

  let service: AccessTokenVerificationService;

  const fetchMock = vi.fn<typeof fetch>();

  beforeAll(async () => {
    [oldKey, newKey, unknownKey] = await Promise.all([
      createSigningKey('old-signing-key'),
      createSigningKey('new-signing-key'),
      createSigningKey('unknown-signing-key'),
    ]);
  }, 15000);

  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ['Date'],
    });

    publishedKeys = [oldKey.jwk];

    fetchMock.mockReset();

    fetchMock.mockImplementation(async () =>
      Response.json({
        keys: publishedKeys,
      }),
    );

    vi.stubGlobal('fetch', fetchMock);

    service = new AccessTokenVerificationService(options);
  });

  afterEach(() => {
    vi.useRealTimers();

    vi.unstubAllGlobals();
  });

  function advanceClock(milliseconds: number): void {
    vi.setSystemTime(Date.now() + milliseconds);
  }

  it('fetches JWKS on the first verification', async () => {
    await service.verify(await signToken(oldKey));

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('reuses cached signing keys', async () => {
    await service.verify(await signToken(oldKey));

    await service.verify(await signToken(oldKey));

    await service.verify(await signToken(oldKey));

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('accepts multiple published signing keys', async () => {
    publishedKeys = [oldKey.jwk, newKey.jwk];

    await expect(service.verify(await signToken(oldKey))).resolves.toBeDefined();

    await expect(service.verify(await signToken(newKey))).resolves.toBeDefined();

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('rejects an unknown signing key', async () => {
    await expect(service.verify(await signToken(unknownKey))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('does not repeatedly fetch JWKS during cooldown', async () => {
    await service.verify(await signToken(oldKey));

    const token = await signToken(unknownKey);

    for (let index = 0; index < 3; index++) {
      await expect(service.verify(token)).rejects.toBeInstanceOf(UnauthorizedException);
    }

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('refreshes JWKS for a rotated key after cooldown', async () => {
    await service.verify(await signToken(oldKey));

    publishedKeys = [oldKey.jwk, newKey.jwk];

    advanceClock(AUTHENTICATION_POLICY.jwksCooldownDurationMs + 1);

    await expect(service.verify(await signToken(newKey))).resolves.toBeDefined();

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('continues accepting the previous key during rotation overlap', async () => {
    await service.verify(await signToken(oldKey));

    publishedKeys = [oldKey.jwk, newKey.jwk];

    advanceClock(AUTHENTICATION_POLICY.jwksCooldownDurationMs + 1);

    await service.verify(await signToken(newKey));

    await expect(service.verify(await signToken(oldKey))).resolves.toBeDefined();

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('refreshes signing keys when the cache expires', async () => {
    await service.verify(await signToken(oldKey));

    advanceClock(AUTHENTICATION_POLICY.jwksCacheMaxAgeMs + 1);

    await service.verify(await signToken(oldKey));

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('rejects a removed signing key after cache expiration', async () => {
    const token = await signToken(oldKey);

    await service.verify(token);

    publishedKeys = [newKey.jwk];

    advanceClock(AUTHENTICATION_POLICY.jwksCacheMaxAgeMs + 1);

    await expect(service.verify(token)).rejects.toBeInstanceOf(UnauthorizedException);

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('uses a fresh cached key during a temporary JWKS outage', async () => {
    await service.verify(await signToken(oldKey));

    fetchMock.mockRejectedValue(new TypeError('Network unavailable'));

    await expect(service.verify(await signToken(oldKey))).resolves.toBeDefined();

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('fails closed when expired JWKS cannot be refreshed', async () => {
    await service.verify(await signToken(oldKey));

    advanceClock(AUTHENTICATION_POLICY.jwksCacheMaxAgeMs + 1);

    fetchMock.mockRejectedValue(new TypeError('Network unavailable'));

    await expect(service.verify(await signToken(oldKey))).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('fails closed when JWKS returns HTTP 503', async () => {
    fetchMock.mockImplementation(
      async () =>
        new Response(null, {
          status: 503,
        }),
    );

    await expect(service.verify(await signToken(oldKey))).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('rejects malformed JWKS responses', async () => {
    fetchMock.mockImplementation(async () =>
      Response.json({
        invalid: true,
      }),
    );

    await expect(service.verify(await signToken(oldKey))).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('rejects an empty signing key set', async () => {
    publishedKeys = [];

    await expect(service.verify(await signToken(oldKey))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('shares the JWKS fetch across concurrent verifications', async () => {
    const tokens = await Promise.all(Array.from({ length: 10 }, () => signToken(oldKey)));

    const results = await Promise.all(tokens.map((token) => service.verify(token)));

    expect(results).toHaveLength(10);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
