import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';

import { tmpdir } from 'node:os';

import { join } from 'node:path';

import { generateKeyPairSync } from 'node:crypto';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { JWKS_POLICY } from '../constants/jwks.constants.js';

import { calculateKeyId } from '../utils/signing-key.util.js';

import { KeyRingSigningKeyProvider } from './key-ring-signing-key.provider.js';

interface KeyFixture {
  readonly keyId: string;

  readonly privateKeyPath: string;

  readonly publicKeyPath: string;
}

describe('KeyRingSigningKeyProvider', () => {
  let directory: string;

  let first: KeyFixture;

  let second: KeyFixture;

  function createKey(name: string): KeyFixture {
    const pair = generateKeyPairSync('rsa', {
      modulusLength: 2048,
    });

    const privateKeyPath = join(directory, `${name}.private.pem`);

    const publicKeyPath = join(directory, `${name}.public.pem`);

    writeFileSync(
      privateKeyPath,

      pair.privateKey.export({
        format: 'pem',
        type: 'pkcs8',
      }),

      {
        mode: 0o600,
      },
    );

    writeFileSync(
      publicKeyPath,

      pair.publicKey.export({
        format: 'pem',
        type: 'spki',
      }),
    );

    return {
      keyId: calculateKeyId(pair.publicKey),

      privateKeyPath,

      publicKeyPath,
    };
  }

  beforeAll(() => {
    directory = mkdtempSync(join(tmpdir(), 'vidyaverse-key-ring-'));

    first = createKey('first');

    second = createKey('second');
  });

  afterAll(() => {
    if (directory) {
      rmSync(directory, {
        recursive: true,
        force: true,
      });
    }
  });

  function createProvider() {
    return new KeyRingSigningKeyProvider({
      activePrivateKeyPath: first.privateKeyPath,

      activePublicKeyPath: first.publicKeyPath,

      additionalVerificationKeys: [
        {
          publicKeyPath: second.publicKeyPath,
        },
      ],
    });
  }

  it('returns the configured active signing key', () => {
    const provider = createProvider();

    expect(provider.getActiveSigningKey().keyId).toBe(first.keyId);
  });

  it('returns the active verification key', () => {
    const provider = createProvider();

    expect(provider.getVerificationKey(first.keyId)?.keyId).toBe(first.keyId);
  });

  it('returns additional verification keys', () => {
    const provider = createProvider();

    expect(provider.getVerificationKey(second.keyId)?.keyId).toBe(second.keyId);
  });

  it('publishes all configured public keys', () => {
    const provider = createProvider();

    expect(
      provider
        .listVerificationKeys()
        .map((key) => key.keyId)
        .sort(),
    ).toEqual([first.keyId, second.keyId].sort());
  });

  it('does not publish private keys', () => {
    const provider = createProvider();

    for (const key of provider.listVerificationKeys()) {
      expect(key).not.toHaveProperty('privateKey');

      expect(key.publicKey.type).toBe('public');
    }
  });

  it('returns null for unknown key identifiers', () => {
    expect(createProvider().getVerificationKey('unknown-key')).toBeNull();
  });

  it('supports a single active signing key', () => {
    const provider = new KeyRingSigningKeyProvider({
      activePrivateKeyPath: first.privateKeyPath,

      additionalVerificationKeys: [],
    });

    expect(provider.listVerificationKeys()).toHaveLength(1);
  });

  it('supports activating the next signing key', () => {
    const provider = new KeyRingSigningKeyProvider({
      activePrivateKeyPath: second.privateKeyPath,

      activePublicKeyPath: second.publicKeyPath,

      additionalVerificationKeys: [
        {
          publicKeyPath: first.publicKeyPath,
        },
      ],
    });

    expect(provider.getActiveSigningKey().keyId).toBe(second.keyId);

    expect(provider.getVerificationKey(first.keyId)).not.toBeNull();
  });

  it('rejects duplicate active verification keys', () => {
    expect(
      () =>
        new KeyRingSigningKeyProvider({
          activePrivateKeyPath: first.privateKeyPath,

          additionalVerificationKeys: [
            {
              publicKeyPath: first.publicKeyPath,
            },
          ],
        }),
    ).toThrow('Duplicate verification key identifier');
  });

  it('rejects duplicate additional verification keys', () => {
    expect(
      () =>
        new KeyRingSigningKeyProvider({
          activePrivateKeyPath: first.privateKeyPath,

          additionalVerificationKeys: [
            {
              publicKeyPath: second.publicKeyPath,
            },
            {
              publicKeyPath: second.publicKeyPath,
            },
          ],
        }),
    ).toThrow('Duplicate verification key identifier');
  });

  it('rejects excessive key counts', () => {
    expect(
      () =>
        new KeyRingSigningKeyProvider({
          activePrivateKeyPath: first.privateKeyPath,

          additionalVerificationKeys: Array.from(
            {
              length: JWKS_POLICY.maximumPublishedKeys,
            },

            () => ({
              publicKeyPath: second.publicKeyPath,
            }),
          ),
        }),
    ).toThrow('Signing key ring exceeds maximum key count');
  });

  it('rejects mismatched active key pairs', () => {
    expect(
      () =>
        new KeyRingSigningKeyProvider({
          activePrivateKeyPath: first.privateKeyPath,

          activePublicKeyPath: second.publicKeyPath,

          additionalVerificationKeys: [],
        }),
    ).toThrow();
  });

  it('rejects missing active private keys', () => {
    expect(
      () =>
        new KeyRingSigningKeyProvider({
          activePrivateKeyPath: join(directory, 'missing.pem'),

          additionalVerificationKeys: [],
        }),
    ).toThrow('Unable to load active private signing key');
  });

  it('rejects missing additional public keys', () => {
    expect(
      () =>
        new KeyRingSigningKeyProvider({
          activePrivateKeyPath: first.privateKeyPath,

          additionalVerificationKeys: [
            {
              publicKeyPath: join(directory, 'missing.pem'),
            },
          ],
        }),
    ).toThrow('Unable to load additional verification key');
  });

  it('rejects private keys as additional verification keys', () => {
    expect(
      () =>
        new KeyRingSigningKeyProvider({
          activePrivateKeyPath: first.privateKeyPath,

          additionalVerificationKeys: [
            {
              publicKeyPath: second.privateKeyPath,
            },
          ],
        }),
    ).toThrow();
  });

  it('returns immutable key descriptors', () => {
    const provider = createProvider();

    expect(Object.isFrozen(provider.getActiveSigningKey())).toBe(true);

    expect(Object.isFrozen(provider.listVerificationKeys())).toBe(true);

    for (const key of provider.listVerificationKeys()) {
      expect(Object.isFrozen(key)).toBe(true);
    }
  });
});
