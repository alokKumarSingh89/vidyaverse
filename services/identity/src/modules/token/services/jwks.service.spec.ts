import { describe, expect, it } from 'vitest';

import { JWKS_POLICY } from '../constants/jwks.constants.js';

import type { SigningKeyProvider } from '../providers/signing-key.provider.js';

import type { SigningKey } from '../types/signing-key.types.js';

import { generateRsaKeyPair } from '../utils/rsa-signature.util.js';

import {
  calculateKeyId,
  toVerificationKey,
} from '../utils/signing-key.util.js';

import { JwksService } from './jwks.service.js';

function createSigningKey(): SigningKey {
  const pair = generateRsaKeyPair();

  return {
    ...pair,

    algorithm: 'RS256',

    keyId: calculateKeyId(pair.publicKey),
  };
}

describe('JwksService', () => {
  const first = createSigningKey();

  const second = createSigningKey();

  function createService(keys: SigningKey[]): JwksService {
    const verificationKeys = keys.map(toVerificationKey);

    const provider: SigningKeyProvider = {
      getActiveSigningKey: () => first,

      getVerificationKey: (keyId) =>
        verificationKeys.find((key) => key.keyId === keyId) ?? null,

      listVerificationKeys: () => verificationKeys,
    };

    return new JwksService(provider);
  }

  it('publishes a single verification key', () => {
    const service = createService([first]);

    const document = service.getDocument();

    expect(document.body.keys).toHaveLength(1);

    expect(document.body.keys[0]?.kid).toBe(first.keyId);
  });

  it('publishes multiple verification keys', () => {
    const service = createService([first, second]);

    expect(service.getDocument().body.keys).toHaveLength(2);
  });

  it('produces a deterministic key order', () => {
    const firstService = createService([first, second]);

    const secondService = createService([second, first]);

    expect(firstService.getDocument().body).toEqual(
      secondService.getDocument().body,
    );
  });

  it('produces a stable ETag', () => {
    const service = createService([first]);

    expect(service.getDocument().etag).toBe(service.getDocument().etag);
  });

  it('produces the same ETag for equivalent key sets', () => {
    expect(createService([first, second]).getDocument().etag).toBe(
      createService([second, first]).getDocument().etag,
    );
  });

  it('changes the ETag when the key set changes', () => {
    expect(createService([first]).getDocument().etag).not.toBe(
      createService([first, second]).getDocument().etag,
    );
  });

  it('rejects an empty key set', () => {
    expect(() => createService([]).getDocument()).toThrow(
      'Invalid published verification key count',
    );
  });

  it('rejects excessive published keys', () => {
    const keys = Array.from(
      {
        length: JWKS_POLICY.maximumPublishedKeys + 1,
      },
      () => first,
    );

    expect(() => createService(keys).getDocument()).toThrow(
      'Invalid published verification key count',
    );
  });

  it('rejects duplicate key identifiers', () => {
    expect(() => createService([first, first]).getDocument()).toThrow(
      'Duplicate verification key identifiers',
    );
  });

  it('rejects a mismatched key identifier', () => {
    const invalidKey = {
      ...first,

      keyId: second.keyId,
    };

    expect(() => createService([invalidKey]).getDocument()).toThrow(
      'Verification key identifier mismatch',
    );
  });

  it('returns an immutable JWKS document', () => {
    const document = createService([first]).getDocument();

    expect(Object.isFrozen(document)).toBe(true);

    expect(Object.isFrozen(document.body)).toBe(true);

    expect(Object.isFrozen(document.body.keys)).toBe(true);

    expect(Object.isFrozen(document.body.keys[0])).toBe(true);
  });

  it('never publishes private key material', () => {
    const document = createService([first, second]).getDocument();

    for (const key of document.body.keys) {
      expect(Object.keys(key).sort()).toEqual([
        'alg',
        'e',
        'kid',
        'kty',
        'n',
        'use',
      ]);
    }
  });
});
