import { createHash, generateKeyPairSync } from 'node:crypto';

import { beforeAll, describe, expect, it } from 'vitest';

import {
  generateRsaKeyPair,
  signRsaSha256,
  verifyRsaSha256,
} from './rsa-signature.util.js';

import {
  calculateKeyId,
  exportPublicRsaJwk,
  loadSigningKey,
  toVerificationKey,
} from './signing-key.util.js';

import type { RsaKeyPair } from '../types/signing-key.types.js';

describe('Signing key utilities', () => {
  let primary: RsaKeyPair;

  let secondary: RsaKeyPair;

  let privatePem: string;

  let publicPem: string;

  beforeAll(() => {
    primary = generateRsaKeyPair();

    secondary = generateRsaKeyPair();

    privatePem = primary.privateKey
      .export({
        type: 'pkcs8',
        format: 'pem',
      })
      .toString();

    publicPem = primary.publicKey
      .export({
        type: 'spki',
        format: 'pem',
      })
      .toString();
  });

  it('loads a valid RSA signing key pair', () => {
    const key = loadSigningKey(privatePem, publicPem);

    expect(key.algorithm).toBe('RS256');

    expect(key.privateKey.type).toBe('private');

    expect(key.publicKey.type).toBe('public');
  });

  it('derives the public key from the private key', () => {
    const key = loadSigningKey(privatePem);

    expect(calculateKeyId(key.publicKey)).toBe(
      calculateKeyId(primary.publicKey),
    );
  });

  it('generates a 43-character base64url key identifier', () => {
    const keyId = calculateKeyId(primary.publicKey);

    expect(keyId).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('generates deterministic key identifiers', () => {
    const first = loadSigningKey(privatePem);

    const second = loadSigningKey(privatePem, publicPem);

    expect(first.keyId).toBe(second.keyId);
  });

  it('generates different identifiers for different keys', () => {
    expect(calculateKeyId(primary.publicKey)).not.toBe(
      calculateKeyId(secondary.publicKey),
    );
  });

  it('uses canonical RSA JWK member ordering', () => {
    const jwk = primary.publicKey.export({
      format: 'jwk',
    });

    const canonical = JSON.stringify({
      e: jwk.e,
      kty: 'RSA',
      n: jwk.n,
    });

    const expected = createHash('sha256')
      .update(canonical, 'utf8')
      .digest('base64url');

    expect(calculateKeyId(primary.publicKey)).toBe(expected);
  });

  it('rejects mismatched public and private keys', () => {
    const otherPublicPem = secondary.publicKey
      .export({
        type: 'spki',
        format: 'pem',
      })
      .toString();

    expect(() => loadSigningKey(privatePem, otherPublicPem)).toThrow(
      'RSA signing key pair mismatch',
    );
  });

  it('rejects malformed private PEM', () => {
    expect(() => loadSigningKey('invalid-private-key')).toThrow(
      'Invalid private signing key PEM',
    );
  });

  it('rejects malformed public PEM', () => {
    expect(() => loadSigningKey(privatePem, 'invalid-public-key')).toThrow(
      'Invalid public verification key PEM',
    );
  });

  it('rejects a public key as private input', () => {
    expect(() => loadSigningKey(publicPem)).toThrow(
      'Invalid private signing key PEM',
    );
  });

  it('rejects private PEM as public input', () => {
    expect(() => loadSigningKey(privatePem, privatePem)).toThrow(
      'Invalid public verification key PEM',
    );
  });

  it('rejects unsupported elliptic curve keys', () => {
    const { privateKey } = generateKeyPairSync('ec', {
      namedCurve: 'prime256v1',
    });

    const pem = privateKey
      .export({
        type: 'pkcs8',
        format: 'pem',
      })
      .toString();

    expect(() => loadSigningKey(pem)).toThrow(
      'Unsupported asymmetric key type',
    );
  });

  it('rejects weak RSA keys', () => {
    const { privateKey } = generateKeyPairSync('rsa', {
      modulusLength: 1024,
    });

    const pem = privateKey
      .export({
        type: 'pkcs8',
        format: 'pem',
      })
      .toString();

    expect(() => loadSigningKey(pem)).toThrow(
      'RSA key does not meet minimum security requirements',
    );
  });

  it('exports only public JWK parameters', () => {
    const jwk = exportPublicRsaJwk(primary.publicKey);

    expect(Object.keys(jwk).sort()).toEqual(['e', 'kty', 'n']);

    expect(jwk.kty).toBe('RSA');

    expect(jwk.e).toBe('AQAB');
  });

  it('rejects private key JWK export', () => {
    expect(() => exportPublicRsaJwk(primary.privateKey)).toThrow(
      'Expected an RSA public key',
    );
  });

  it('removes private key material from verification objects', () => {
    const signingKey = loadSigningKey(privatePem);

    const verificationKey = toVerificationKey(signingKey);

    expect(Object.keys(verificationKey).sort()).toEqual([
      'algorithm',
      'keyId',
      'publicKey',
    ]);

    expect(verificationKey).not.toHaveProperty('privateKey');
  });

  it('freezes the signing key metadata object', () => {
    const key = loadSigningKey(privatePem);

    expect(Object.isFrozen(key)).toBe(true);
  });

  it('signs and verifies using loaded PEM keys', () => {
    const key = loadSigningKey(privatePem, publicPem);

    const message = Buffer.from('VidyaVerse authentication');

    const signature = signRsaSha256(message, key.privateKey);

    expect(verifyRsaSha256(message, signature, key.publicKey)).toBe(true);
  });
});
