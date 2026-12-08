import { randomUUID } from 'node:crypto';

import { UnauthorizedException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { validateAccessTokenClaims } from './access-token-claims.util.js';

const options = {
  issuer: 'urn:vidyaverse:identity:test',

  audience: 'vidyaverse-api',

  identityBaseUrl: 'https://identity.example.com',

  accessTokenTtlSeconds: 300,

  allowInsecureLoopback: false,
};

const now = 10000;

const payload = {
  sub: randomUUID(),

  sid: randomUUID(),

  jti: randomUUID(),

  iss: options.issuer,

  aud: options.audience,

  iat: now,

  exp: now + 300,
};

describe('validateAccessTokenClaims', () => {
  it('returns verified token claims', () => {
    expect(validateAccessTokenClaims(payload, options, now)).toEqual({
      userId: payload.sub,

      sessionId: payload.sid,

      tokenId: payload.jti,

      issuedAt: payload.iat,

      expiresAt: payload.exp,
    });
  });

  it.each([
    { sub: 'invalid' },

    { sid: 'invalid' },

    { jti: 'invalid' },

    { iss: 'unknown-issuer' },

    { aud: 'unknown-audience' },

    { aud: [options.audience] },

    { iat: undefined },

    { exp: undefined },

    { iat: -1 },

    { iat: now + 0.5 },

    { exp: now },

    { exp: now + 301 },

    { iat: now + 6, exp: now + 306 },

    { iat: now - 300, exp: now - 5 },
  ])('rejects invalid claims: %j', (overrides) => {
    expect(() => validateAccessTokenClaims({ ...payload, ...overrides }, options, now)).toThrow(
      UnauthorizedException,
    );
  });

  it('accepts clock skew within the allowed tolerance', () => {
    expect(
      validateAccessTokenClaims(
        {
          ...payload,
          iat: now + 4,
          exp: now + 304,
        },
        options,
        now,
      ),
    ).toBeDefined();
  });

  it('returns immutable claims', () => {
    expect(Object.isFrozen(validateAccessTokenClaims(payload, options, now))).toBe(true);
  });
});
