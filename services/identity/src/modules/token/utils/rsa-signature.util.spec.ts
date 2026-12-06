import { generateKeyPairSync, createSecretKey } from 'node:crypto';

import { beforeAll, describe, expect, it } from 'vitest';

import type { RsaKeyPair } from '../types/signing-key.types.js';

import {
  generateRsaKeyPair,
  signRsaSha256,
  verifyRsaSha256,
} from './rsa-signature.util.js';

describe('RSA SHA-256 signature utilities', () => {
  let primary: RsaKeyPair;

  let secondary: RsaKeyPair;

  const message = Buffer.from('VidyaVerse authentication', 'utf8');

  beforeAll(() => {
    primary = generateRsaKeyPair();

    secondary = generateRsaKeyPair();
  });

  it('generates an RSA private key', () => {
    expect(primary.privateKey.type).toBe('private');

    expect(primary.privateKey.asymmetricKeyType).toBe('rsa');
  });

  it('generates an RSA public key', () => {
    expect(primary.publicKey.type).toBe('public');

    expect(primary.publicKey.asymmetricKeyType).toBe('rsa');
  });

  it('generates a 2048-bit RSA key', () => {
    expect(primary.publicKey.asymmetricKeyDetails?.modulusLength).toBe(2048);
  });

  it('signs a message using the private key', () => {
    const signature = signRsaSha256(message, primary.privateKey);

    expect(Buffer.isBuffer(signature)).toBe(true);

    expect(signature.length).toBe(256);
  });

  it('verifies a valid signature', () => {
    const signature = signRsaSha256(message, primary.privateKey);

    expect(verifyRsaSha256(message, signature, primary.publicKey)).toBe(true);
  });

  it('rejects a modified message', () => {
    const signature = signRsaSha256(message, primary.privateKey);

    const modified = Buffer.from('VidyaVerse administrator');

    expect(verifyRsaSha256(modified, signature, primary.publicKey)).toBe(false);
  });

  it('rejects a modified signature', () => {
    const signature = signRsaSha256(message, primary.privateKey);

    const modified = Buffer.from(signature);

    modified[0] = modified[0]! ^ 1;

    expect(verifyRsaSha256(message, modified, primary.publicKey)).toBe(false);
  });

  it('rejects verification with another public key', () => {
    const signature = signRsaSha256(message, primary.privateKey);

    expect(verifyRsaSha256(message, signature, secondary.publicKey)).toBe(
      false,
    );
  });

  it('rejects signing with a public key', () => {
    expect(() => signRsaSha256(message, primary.publicKey)).toThrow(
      'Expected an RSA private key',
    );
  });

  it('rejects verification with a private key', () => {
    const signature = signRsaSha256(message, primary.privateKey);

    expect(() =>
      verifyRsaSha256(message, signature, primary.privateKey),
    ).toThrow('Expected an RSA public key');
  });

  it('rejects symmetric keys', () => {
    const secret = createSecretKey(Buffer.alloc(32, 1));

    expect(() => signRsaSha256(message, secret)).toThrow(
      'Expected an RSA private key',
    );
  });

  it('rejects elliptic curve signing keys', () => {
    const { privateKey } = generateKeyPairSync('ec', {
      namedCurve: 'prime256v1',
    });

    expect(() => signRsaSha256(message, privateKey)).toThrow(
      'Unsupported asymmetric key type',
    );
  });

  it('rejects elliptic curve verification keys', () => {
    const { publicKey } = generateKeyPairSync('ec', {
      namedCurve: 'prime256v1',
    });

    const signature = signRsaSha256(message, primary.privateKey);

    expect(() => verifyRsaSha256(message, signature, publicKey)).toThrow(
      'Unsupported asymmetric key type',
    );
  });

  it('rejects RSA signing keys below 2048 bits', () => {
    const { privateKey } = generateKeyPairSync('rsa', {
      modulusLength: 1024,
    });

    expect(() => signRsaSha256(message, privateKey)).toThrow(
      'RSA key does not meet minimum security requirements',
    );
  });

  it('rejects RSA verification keys below 2048 bits', () => {
    const { publicKey } = generateKeyPairSync('rsa', {
      modulusLength: 1024,
    });

    const signature = signRsaSha256(message, primary.privateKey);

    expect(() => verifyRsaSha256(message, signature, publicKey)).toThrow(
      'RSA key does not meet minimum security requirements',
    );
  });

  it('supports Unicode messages', () => {
    const unicode = Buffer.from('विद्यावर्स — शिक्षा', 'utf8');

    const signature = signRsaSha256(unicode, primary.privateKey);

    expect(verifyRsaSha256(unicode, signature, primary.publicKey)).toBe(true);
  });

  it('supports empty messages at the cryptographic layer', () => {
    const empty = Buffer.alloc(0);

    const signature = signRsaSha256(empty, primary.privateKey);

    expect(verifyRsaSha256(empty, signature, primary.publicKey)).toBe(true);
  });

  it('rejects an empty signature', () => {
    expect(verifyRsaSha256(message, Buffer.alloc(0), primary.publicKey)).toBe(
      false,
    );
  });

  it('rejects a truncated signature', () => {
    const signature = signRsaSha256(message, primary.privateKey);

    expect(
      verifyRsaSha256(message, signature.subarray(0, 10), primary.publicKey),
    ).toBe(false);
  });

  it('produces deterministic PKCS1 v1.5 signatures', () => {
    const first = signRsaSha256(message, primary.privateKey);

    const second = signRsaSha256(message, primary.privateKey);

    expect(first).toEqual(second);
  });
});
