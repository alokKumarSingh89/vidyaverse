import { randomUUID } from 'node:crypto';

import type { JWTPayload } from 'jose';

import { describe, expect, it } from 'vitest';

import { InvalidAccessTokenError } from '../errors/invalid-access-token.error.js';

import {
  isUuid,
  toAuthenticatedPrincipal,
  validateAccessTokenClaims,
  validateAccessTokenOptions,
} from './access-token-claims.util.js';

const NOW = 1_796_544_000;

const OPTIONS = {
  issuer: 'urn:vidyaverse:identity:test',
  audience: 'vidyaverse-api',
};

function createPayload(overrides: Partial<JWTPayload> = {}): JWTPayload {
  return {
    sub: randomUUID(),
    sid: randomUUID(),
    jti: randomUUID(),
    iss: OPTIONS.issuer,
    aud: OPTIONS.audience,
    iat: NOW,
    exp: NOW + 300,
    ...overrides,
  };
}

describe('Access token claims utilities', () => {
  it('accepts valid access token claims', () => {
    const payload = createPayload();

    expect(validateAccessTokenClaims(payload, OPTIONS, NOW)).toEqual(payload);
  });

  it.each([undefined, null, 123, '', 'invalid-uuid'])(
    'rejects invalid UUID input: %s',
    (value) => {
      expect(isUuid(value)).toBe(false);
    },
  );

  it.each(['sub', 'sid', 'jti'] as const)('rejects malformed %s', (claim) => {
    const payload = createPayload({
      [claim]: 'invalid-identifier',
    });

    expect(() => validateAccessTokenClaims(payload, OPTIONS, NOW)).toThrow(
      InvalidAccessTokenError,
    );
  });

  it('rejects an incorrect issuer', () => {
    expect(() =>
      validateAccessTokenClaims(
        createPayload({
          iss: 'untrusted-issuer',
        }),
        OPTIONS,
        NOW,
      ),
    ).toThrow(InvalidAccessTokenError);
  });

  it('rejects an incorrect audience', () => {
    expect(() =>
      validateAccessTokenClaims(
        createPayload({
          aud: 'another-api',
        }),
        OPTIONS,
        NOW,
      ),
    ).toThrow(InvalidAccessTokenError);
  });

  it('rejects an array audience', () => {
    expect(() =>
      validateAccessTokenClaims(
        createPayload({
          aud: [OPTIONS.audience],
        }),
        OPTIONS,
        NOW,
      ),
    ).toThrow(InvalidAccessTokenError);
  });

  it('rejects a missing issued-at claim', () => {
    expect(() =>
      validateAccessTokenClaims(
        createPayload({
          iat: undefined,
        }),
        OPTIONS,
        NOW,
      ),
    ).toThrow(InvalidAccessTokenError);
  });

  it('rejects a fractional timestamp', () => {
    expect(() =>
      validateAccessTokenClaims(
        createPayload({
          iat: NOW + 0.5,
        }),
        OPTIONS,
        NOW,
      ),
    ).toThrow(InvalidAccessTokenError);
  });

  it('rejects excessive token lifetime', () => {
    expect(() =>
      validateAccessTokenClaims(
        createPayload({
          exp: NOW + 301,
        }),
        OPTIONS,
        NOW,
      ),
    ).toThrow(InvalidAccessTokenError);
  });

  it('rejects expiration equal to issuance', () => {
    expect(() =>
      validateAccessTokenClaims(
        createPayload({
          exp: NOW,
        }),
        OPTIONS,
        NOW,
      ),
    ).toThrow(InvalidAccessTokenError);
  });

  it('rejects future issuance beyond tolerance', () => {
    expect(() =>
      validateAccessTokenClaims(
        createPayload({
          iat: NOW + 6,
          exp: NOW + 306,
        }),
        OPTIONS,
        NOW,
      ),
    ).toThrow(InvalidAccessTokenError);
  });

  it('accepts future issuance within tolerance', () => {
    expect(() =>
      validateAccessTokenClaims(
        createPayload({
          iat: NOW + 4,
          exp: NOW + 304,
        }),
        OPTIONS,
        NOW,
      ),
    ).not.toThrow();
  });

  it('accepts expiration within clock tolerance', () => {
    expect(() =>
      validateAccessTokenClaims(
        createPayload({
          iat: NOW - 304,
          exp: NOW - 4,
        }),
        OPTIONS,
        NOW,
      ),
    ).not.toThrow();
  });

  it('rejects expiration at tolerance boundary', () => {
    expect(() =>
      validateAccessTokenClaims(
        createPayload({
          iat: NOW - 305,
          exp: NOW - 5,
        }),
        OPTIONS,
        NOW,
      ),
    ).toThrow(InvalidAccessTokenError);
  });

  it('maps claims to a safe application principal', () => {
    const payload = createPayload({
      password: 'unexpected-sensitive-value',
      role: 'ADMIN',
    });

    const claims = validateAccessTokenClaims(payload, OPTIONS, NOW);

    const principal = toAuthenticatedPrincipal(claims);

    expect(principal).toEqual({
      userId: payload.sub,
      sessionId: payload.sid,
      tokenId: payload.jti,
      issuedAt: payload.iat,
      expiresAt: payload.exp,
    });

    expect(principal).not.toHaveProperty('password');

    expect(principal).not.toHaveProperty('role');
  });

  it('rejects empty issuer configuration', () => {
    expect(() =>
      validateAccessTokenOptions({
        ...OPTIONS,
        issuer: '',
      }),
    ).toThrow('Invalid JWT issuer configuration');
  });

  it('rejects empty audience configuration', () => {
    expect(() =>
      validateAccessTokenOptions({
        ...OPTIONS,
        audience: '',
      }),
    ).toThrow('Invalid JWT audience configuration');
  });

  it('rejects whitespace in issuer configuration', () => {
    expect(() =>
      validateAccessTokenOptions({
        ...OPTIONS,
        issuer: 'invalid issuer',
      }),
    ).toThrow('Invalid JWT issuer configuration');
  });

  it('returns immutable token configuration', () => {
    expect(Object.isFrozen(validateAccessTokenOptions(OPTIONS))).toBe(true);
  });
});
