import { randomUUID } from 'node:crypto';

import { Controller, Get, Res, type INestApplication } from '@nestjs/common';

import { Test } from '@nestjs/testing';

import type { Response } from 'express';

import { SignJWT } from 'jose';

import request from 'supertest';

import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { JwksController } from '../src/modules/token/controllers/jwks.controller.js';

import { InvalidAccessTokenError } from '../src/modules/token/errors/invalid-access-token.error.js';

import {
  SIGNING_KEY_PROVIDER,
  type SigningKeyProvider,
} from '../src/modules/token/providers/signing-key.provider.js';

import { AccessTokenService } from '../src/modules/token/services/access-token.service.js';

import { JwksService } from '../src/modules/token/services/jwks.service.js';

import { RemoteTokenVerifierService } from '../src/modules/token/services/remote-token-verifier.service.js';

import { ACCESS_TOKEN_OPTIONS } from '../src/modules/token/types/access-token.types.js';

import type { SigningKey } from '../src/modules/token/types/signing-key.types.js';

import { generateRsaKeyPair } from '../src/modules/token/utils/rsa-signature.util.js';

import {
  calculateKeyId,
  toVerificationKey,
} from '../src/modules/token/utils/signing-key.util.js';

const OPTIONS = {
  issuer: 'urn:vidyaverse:identity:test',

  audience: 'vidyaverse-api',
};

function createSigningKey(): SigningKey {
  const pair = generateRsaKeyPair();

  return {
    ...pair,

    algorithm: 'RS256',

    keyId: calculateKeyId(pair.publicKey),
  };
}

describe('JWKS HTTP integration', () => {
  let app: INestApplication;

  let accessTokens: AccessTokenService;

  let baseUrl: string;

  let primary: SigningKey;

  let secondary: SigningKey;

  let publishedKeys: SigningKey[];

  let activeKey: SigningKey;

  let redirectRequests = 0;

  let targetRequests = 0;

  const input = {
    userId: randomUUID(),

    sessionId: randomUUID(),
  };

  const listVerificationKeys = vi.fn(() =>
    publishedKeys.map(toVerificationKey),
  );

  beforeAll(async () => {
    primary = createSigningKey();

    secondary = createSigningKey();

    publishedKeys = [primary];

    activeKey = primary;

    const provider: SigningKeyProvider = {
      getActiveSigningKey: () => activeKey,

      getVerificationKey: (keyId) => {
        const key = publishedKeys.find(
          (candidate) => candidate.keyId === keyId,
        );

        return key ? toVerificationKey(key) : null;
      },

      listVerificationKeys,
    };

    const moduleRef = await Test.createTestingModule({
      controllers: [JwksController],

      providers: [
        AccessTokenService,

        JwksService,

        {
          provide: SIGNING_KEY_PROVIDER,
          useValue: provider,
        },

        {
          provide: ACCESS_TOKEN_OPTIONS,
          useValue: OPTIONS,
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication();

    await app.listen(0, '127.0.0.1');

    baseUrl = await app.getUrl();

    accessTokens = app.get(AccessTokenService);
  });

  beforeEach(() => {
    publishedKeys = [primary];

    activeKey = primary;

    listVerificationKeys.mockClear();
  });

  afterAll(async () => {
    await app?.close();
  });

  function createRemoteVerifier(): RemoteTokenVerifierService {
    return new RemoteTokenVerifierService({
      ...OPTIONS,

      jwksUrl: `${baseUrl}/.well-known/jwks.json`,

      allowInsecureLoopback: true,
    });
  }

  async function issueToken(): Promise<string> {
    const result = await accessTokens.issue(input);

    return result.accessToken;
  }

  it('returns a public JWKS document', async () => {
    const response = await request(app.getHttpServer())
      .get('/.well-known/jwks.json')
      .expect(200);

    expect(response.body.keys).toHaveLength(1);

    expect(response.body.keys[0].kid).toBe(primary.keyId);
  });

  it('returns the correct content type', async () => {
    await request(app.getHttpServer())
      .get('/.well-known/jwks.json')
      .expect('Content-Type', /application\/jwk-set\+json/)
      .expect(200);
  });

  it('returns public cache headers', async () => {
    await request(app.getHttpServer())
      .get('/.well-known/jwks.json')
      .expect('Cache-Control', 'public, max-age=60, must-revalidate')
      .expect(200);
  });

  it('returns 304 for a matching ETag', async () => {
    const initial = await request(app.getHttpServer())
      .get('/.well-known/jwks.json')
      .expect(200);

    const response = await request(app.getHttpServer())
      .get('/.well-known/jwks.json')
      .set('If-None-Match', initial.headers.etag)
      .expect(304);

    expect(response.text).toBe('');
  });

  it('returns 200 when the key set changes', async () => {
    const initial = await request(app.getHttpServer())
      .get('/.well-known/jwks.json')
      .expect(200);

    publishedKeys = [primary, secondary];

    const response = await request(app.getHttpServer())
      .get('/.well-known/jwks.json')
      .set('If-None-Match', initial.headers.etag)
      .expect(200);

    expect(response.body.keys).toHaveLength(2);

    expect(response.headers.etag).not.toBe(initial.headers.etag);
  });

  it('does not expose private key fields', async () => {
    const response = await request(app.getHttpServer())
      .get('/.well-known/jwks.json')
      .expect(200);

    expect(Object.keys(response.body.keys[0]).sort()).toEqual([
      'alg',
      'e',
      'kid',
      'kty',
      'n',
      'use',
    ]);
  });

  it('verifies a real token using remote public keys', async () => {
    const verifier = createRemoteVerifier();

    const token = await issueToken();

    await expect(verifier.verify(token)).resolves.toMatchObject({
      userId: input.userId,

      sessionId: input.sessionId,
    });
  });

  it('reuses cached public keys', async () => {
    const verifier = createRemoteVerifier();

    const token = await issueToken();

    await verifier.verify(token);

    await verifier.verify(token);

    await verifier.verify(token);

    expect(listVerificationKeys).toHaveBeenCalledTimes(1);
  });

  it('supports concurrent verification', async () => {
    const verifier = createRemoteVerifier();

    const token = await issueToken();

    const results = await Promise.all(
      Array.from({ length: 10 }, () => verifier.verify(token)),
    );

    expect(results).toHaveLength(10);

    expect(results.every((result) => result.userId === input.userId)).toBe(
      true,
    );

    expect(listVerificationKeys).toHaveBeenCalledTimes(1);
  });

  it('rejects a token with a tampered payload', async () => {
    const verifier = createRemoteVerifier();

    const token = await issueToken();

    const segments = token.split('.');

    const payload = JSON.parse(
      Buffer.from(segments[1]!, 'base64url').toString('utf8'),
    );

    segments[1] = Buffer.from(
      JSON.stringify({
        ...payload,

        sub: randomUUID(),
      }),
    ).toString('base64url');

    await expect(verifier.verify(segments.join('.'))).rejects.toThrow(
      InvalidAccessTokenError,
    );
  });

  it('verifies both keys during rotation overlap', async () => {
    publishedKeys = [primary, secondary];

    const firstToken = await issueToken();

    activeKey = secondary;

    const secondToken = await issueToken();

    const verifier = createRemoteVerifier();

    await expect(verifier.verify(firstToken)).resolves.toMatchObject({
      userId: input.userId,
    });

    await expect(verifier.verify(secondToken)).resolves.toMatchObject({
      userId: input.userId,
    });

    expect(listVerificationKeys).toHaveBeenCalledTimes(1);
  });

  it('rejects an unpublished signing key', async () => {
    activeKey = secondary;

    const token = await issueToken();

    const verifier = createRemoteVerifier();

    await expect(verifier.verify(token)).rejects.toThrow(
      InvalidAccessTokenError,
    );
  });

  it('does not repeatedly retrieve keys for unknown kid values during cooldown', async () => {
    const verifier = createRemoteVerifier();

    const token = await issueToken();

    await verifier.verify(token);

    activeKey = secondary;

    const unknownToken = await issueToken();

    for (let index = 0; index < 5; index++) {
      await expect(verifier.verify(unknownToken)).rejects.toThrow(
        InvalidAccessTokenError,
      );
    }

    expect(listVerificationKeys).toHaveBeenCalledTimes(1);
  });

  it('rejects attacker-supplied key URLs before network retrieval', async () => {
    const now = Math.floor(Date.now() / 1000);

    const token = await new SignJWT({
      sid: input.sessionId,
    })
      .setProtectedHeader({
        alg: 'RS256',
        typ: 'at+jwt',
        kid: primary.keyId,

        jku: 'https://untrusted.example.test/jwks',
      })
      .setSubject(input.userId)
      .setIssuer(OPTIONS.issuer)
      .setAudience(OPTIONS.audience)
      .setJti(randomUUID())
      .setIssuedAt(now)
      .setExpirationTime(now + 300)
      .sign(primary.privateKey);

    const verifier = createRemoteVerifier();

    await expect(verifier.verify(token)).rejects.toThrow(
      InvalidAccessTokenError,
    );

    expect(listVerificationKeys).not.toHaveBeenCalled();
  });

  it('rejects HTTP redirects during remote key retrieval', async () => {
    redirectRequests = 0;

    targetRequests = 0;

    @Controller()
    class RedirectController {
      @Get('/.well-known/jwks.json')
      redirect(@Res() response: Response): void {
        redirectRequests++;

        response.redirect(302, '/redirect-target');
      }

      @Get('/redirect-target')
      target(): object {
        targetRequests++;

        return { keys: [] };
      }
    }

    const moduleRef = await Test.createTestingModule({
      controllers: [RedirectController],
    }).compile();

    const redirectApp = moduleRef.createNestApplication();

    try {
      await redirectApp.listen(0, '127.0.0.1');

      const url = await redirectApp.getUrl();

      const verifier = new RemoteTokenVerifierService({
        ...OPTIONS,

        jwksUrl: `${url}/.well-known/jwks.json`,

        allowInsecureLoopback: true,
      });

      const token = await issueToken();

      await expect(verifier.verify(token)).rejects.toThrow();

      expect(redirectRequests).toBe(1);

      expect(targetRequests).toBe(0);
    } finally {
      await redirectApp.close();
    }
  });
});
