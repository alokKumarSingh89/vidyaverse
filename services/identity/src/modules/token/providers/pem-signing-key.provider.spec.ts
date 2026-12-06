import { mkdtempSync, rmSync, writeFileSync, unlinkSync } from 'node:fs';

import { tmpdir } from 'node:os';

import { join } from 'node:path';

import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { generateRsaKeyPair } from '../utils/rsa-signature.util.js';

import { PemSigningKeyProvider } from './pem-signing-key.provider.js';

describe('PemSigningKeyProvider', () => {
  let privatePem: string;

  let publicPem: string;

  let directory: string;

  let privateKeyPath: string;

  let publicKeyPath: string;

  beforeAll(() => {
    const pair = generateRsaKeyPair();

    privatePem = pair.privateKey
      .export({
        type: 'pkcs8',
        format: 'pem',
      })
      .toString();

    publicPem = pair.publicKey
      .export({
        type: 'spki',
        format: 'pem',
      })
      .toString();
  });

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), 'vidyaverse-jwt-test-'));

    privateKeyPath = join(directory, 'private.pem');

    publicKeyPath = join(directory, 'public.pem');

    writeFileSync(privateKeyPath, privatePem, {
      mode: 0o600,
    });

    writeFileSync(publicKeyPath, publicPem, {
      mode: 0o644,
    });
  });

  afterEach(() => {
    rmSync(directory, {
      recursive: true,
      force: true,
    });
  });

  function createProvider() {
    return new PemSigningKeyProvider({
      privateKeyPath,
      publicKeyPath,
    });
  }

  it('loads configured signing keys', () => {
    const provider = createProvider();

    expect(provider.getActiveSigningKey().algorithm).toBe('RS256');
  });

  it('supports deriving the public key', () => {
    const provider = new PemSigningKeyProvider({
      privateKeyPath,
    });

    expect(provider.getActiveSigningKey().publicKey.type).toBe('public');
  });

  it('returns the same loaded signing key', () => {
    const provider = createProvider();

    expect(provider.getActiveSigningKey()).toBe(provider.getActiveSigningKey());
  });

  it('returns the matching verification key', () => {
    const provider = createProvider();

    const active = provider.getActiveSigningKey();

    const verification = provider.getVerificationKey(active.keyId);

    expect(verification?.keyId).toBe(active.keyId);

    expect(verification?.publicKey).toBe(active.publicKey);
  });

  it('returns null for an unknown key identifier', () => {
    const provider = createProvider();

    expect(provider.getVerificationKey('unknown-key')).toBeNull();
  });

  it('lists only public verification keys', () => {
    const provider = createProvider();

    const keys = provider.listVerificationKeys();

    expect(keys).toHaveLength(1);

    expect(keys[0]).not.toHaveProperty('privateKey');
  });

  it('returns a frozen verification key collection', () => {
    const provider = createProvider();

    expect(Object.isFrozen(provider.listVerificationKeys())).toBe(true);
  });

  it('fails when the private key file is missing', () => {
    unlinkSync(privateKeyPath);

    expect(() => createProvider()).toThrow(
      'Unable to load private signing key',
    );
  });

  it('fails when the configured public key file is missing', () => {
    unlinkSync(publicKeyPath);

    expect(() => createProvider()).toThrow(
      'Unable to load public verification key',
    );
  });

  it('fails when the private key file is malformed', () => {
    writeFileSync(privateKeyPath, 'invalid-key');

    expect(() => createProvider()).toThrow('Invalid private signing key PEM');
  });

  it('rejects an empty private key path', () => {
    expect(
      () =>
        new PemSigningKeyProvider({
          privateKeyPath: '',
        }),
    ).toThrow('Unable to load private signing key');
  });

  it('does not read files again after initialization', () => {
    const provider = createProvider();

    const active = provider.getActiveSigningKey();

    unlinkSync(privateKeyPath);

    unlinkSync(publicKeyPath);

    expect(provider.getActiveSigningKey()).toBe(active);

    expect(provider.getVerificationKey(active.keyId)).not.toBeNull();
  });

  it('does not expose filesystem paths in loading errors', () => {
    const missingPath = join(directory, 'confidential-path.pem');

    expect(
      () =>
        new PemSigningKeyProvider({
          privateKeyPath: missingPath,
        }),
    ).toThrow(/^Unable to load private signing key$/);
  });
});
