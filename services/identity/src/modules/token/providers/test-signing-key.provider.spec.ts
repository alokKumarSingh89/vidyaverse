import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TestSigningKeyProvider } from './test-signing-key.provider.js';

describe('TestSigningKeyProvider', () => {
  let provider: TestSigningKeyProvider;

  beforeEach(() => {
    vi.stubEnv('NODE_ENV', 'test');

    provider = new TestSigningKeyProvider();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('generates an RSA signing key', () => {
    const key = provider.getActiveSigningKey();

    expect(key.algorithm).toBe('RS256');

    expect(key.privateKey.type).toBe('private');

    expect(key.publicKey.type).toBe('public');

    expect(key.privateKey.asymmetricKeyType).toBe('rsa');

    expect(
      key.privateKey.asymmetricKeyDetails?.modulusLength,
    ).toBeGreaterThanOrEqual(2048);
  });

  it('returns the same active signing key', () => {
    expect(provider.getActiveSigningKey()).toBe(provider.getActiveSigningKey());
  });

  it('returns the matching verification key', () => {
    const signingKey = provider.getActiveSigningKey();

    const verificationKey = provider.getVerificationKey(signingKey.keyId);

    expect(verificationKey?.keyId).toBe(signingKey.keyId);

    expect(verificationKey).not.toHaveProperty('privateKey');
  });

  it('rejects unknown key identifiers', () => {
    expect(provider.getVerificationKey('unknown-key')).toBeNull();
  });

  it('publishes only verification keys', () => {
    const keys = provider.listVerificationKeys();

    expect(keys).toHaveLength(1);

    expect(keys[0]).not.toHaveProperty('privateKey');
  });

  it('generates independent keys for separate providers', () => {
    const second = new TestSigningKeyProvider();

    expect(provider.getActiveSigningKey().keyId).not.toBe(
      second.getActiveSigningKey().keyId,
    );
  });

  it('returns immutable key descriptors', () => {
    expect(Object.isFrozen(provider.getActiveSigningKey())).toBe(true);

    expect(Object.isFrozen(provider.listVerificationKeys())).toBe(true);

    expect(Object.isFrozen(provider.listVerificationKeys()[0])).toBe(true);
  });

  it.each(['development', 'production'])(
    'rejects the %s environment',
    (environment) => {
      vi.stubEnv('NODE_ENV', environment);

      expect(() => new TestSigningKeyProvider()).toThrow(
        'Test signing keys are restricted to test environments',
      );
    },
  );
});
