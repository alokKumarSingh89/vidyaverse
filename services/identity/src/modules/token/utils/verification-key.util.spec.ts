import { generateKeyPairSync } from 'node:crypto';

import { beforeAll, describe, expect, it } from 'vitest';

import type { KeyObject } from 'node:crypto';

import { calculateKeyId } from './signing-key.util.js';

import { loadVerificationKey } from './verification-key.util.js';

describe('loadVerificationKey', () => {
  let publicKey: KeyObject;

  let privateKey: KeyObject;

  let publicPem: string;

  beforeAll(() => {
    const pair = generateKeyPairSync('rsa', {
      modulusLength: 2048,
    });

    publicKey = pair.publicKey;

    privateKey = pair.privateKey;

    publicPem = publicKey
      .export({
        format: 'pem',
        type: 'spki',
      })
      .toString();
  });

  it('loads a valid RSA public key', () => {
    const key = loadVerificationKey(publicPem);

    expect(key.algorithm).toBe('RS256');

    expect(key.publicKey.type).toBe('public');

    expect(key.publicKey.asymmetricKeyType).toBe('rsa');
  });

  it('calculates a deterministic key identifier', () => {
    expect(loadVerificationKey(publicPem).keyId).toBe(
      calculateKeyId(publicKey),
    );
  });

  it('does not expose private key material', () => {
    const key = loadVerificationKey(publicPem);

    expect(key).not.toHaveProperty('privateKey');
  });

  it('returns an immutable descriptor', () => {
    expect(Object.isFrozen(loadVerificationKey(publicPem))).toBe(true);
  });

  it('rejects private key PEM', () => {
    const pem = privateKey
      .export({
        format: 'pem',
        type: 'pkcs8',
      })
      .toString();

    expect(() => loadVerificationKey(pem)).toThrow();
  });

  it('rejects malformed public key PEM', () => {
    expect(() =>
      loadVerificationKey(
        '-----BEGIN PUBLIC KEY-----\ninvalid\n-----END PUBLIC KEY-----',
      ),
    ).toThrow();
  });

  it('rejects EC public keys', () => {
    const pair = generateKeyPairSync('ec', {
      namedCurve: 'prime256v1',
    });

    const pem = pair.publicKey
      .export({
        format: 'pem',
        type: 'spki',
      })
      .toString();

    expect(() => loadVerificationKey(pem)).toThrow(
      'Unsupported verification key type',
    );
  });

  it('rejects weak RSA public keys', () => {
    const pair = generateKeyPairSync('rsa', {
      modulusLength: 1024,
    });

    const pem = pair.publicKey
      .export({
        format: 'pem',
        type: 'spki',
      })
      .toString();

    expect(() => loadVerificationKey(pem)).toThrow(
      'RSA verification key does not meet security policy',
    );
  });

  it.each(['', 'invalid', ' '])('rejects invalid PEM value %#', (pem) => {
    expect(() => loadVerificationKey(pem)).toThrow();
  });
});
