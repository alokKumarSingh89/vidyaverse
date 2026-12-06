import { generateKeyPairSync, createPublicKey } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { generateRsaKeyPair } from './rsa-signature.util.js';

import { calculateKeyId } from './signing-key.util.js';

import { toPublicRsaJwk } from './public-jwk.util.js';

describe('Public RSA JWK serialization', () => {
  const pair = generateRsaKeyPair();

  it('exports a valid public RSA JWK', () => {
    const jwk = toPublicRsaJwk(pair.publicKey);

    expect(jwk).toEqual({
      kty: 'RSA',
      kid: calculateKeyId(pair.publicKey),
      use: 'sig',
      alg: 'RS256',
      n: expect.any(String),
      e: expect.any(String),
    });
  });

  it('publishes only allowlisted fields', () => {
    const jwk = toPublicRsaJwk(pair.publicKey);

    expect(Object.keys(jwk).sort()).toEqual([
      'alg',
      'e',
      'kid',
      'kty',
      'n',
      'use',
    ]);
  });

  it.each(['d', 'p', 'q', 'dp', 'dq', 'qi', 'oth'])(
    'never publishes private field %s',
    (field) => {
      const jwk = toPublicRsaJwk(pair.publicKey);

      expect(jwk).not.toHaveProperty(field);
    },
  );

  it('rejects private keys', () => {
    expect(() => toPublicRsaJwk(pair.privateKey)).toThrow(
      'Only public keys can be published',
    );
  });

  it('rejects unsupported key types', () => {
    const { publicKey } = generateKeyPairSync('ec', {
      namedCurve: 'prime256v1',
    });

    expect(() => toPublicRsaJwk(publicKey)).toThrow(
      'Unsupported public key type',
    );
  });

  it('rejects weak RSA keys', () => {
    const { publicKey } = generateKeyPairSync('rsa', {
      modulusLength: 1024,
    });

    expect(() => toPublicRsaJwk(publicKey)).toThrow(
      'RSA public key does not meet security policy',
    );
  });

  it('preserves the public key during reconstruction', () => {
    const jwk = toPublicRsaJwk(pair.publicKey);

    const reconstructed = createPublicKey({
      key: { ...jwk },
      format: 'jwk',
    });

    expect(calculateKeyId(reconstructed)).toBe(jwk.kid);
  });

  it('returns an immutable public JWK', () => {
    expect(Object.isFrozen(toPublicRsaJwk(pair.publicKey))).toBe(true);
  });
});
