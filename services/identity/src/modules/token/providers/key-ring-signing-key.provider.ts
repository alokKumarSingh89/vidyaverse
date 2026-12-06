import { readFileSync } from 'node:fs';

import { JWKS_POLICY } from '../constants/jwks.constants.js';

import type { SigningKeyRingOptions } from '../types/key-rotation.types.js';

import type {
  SigningKey,
  VerificationKey,
} from '../types/signing-key.types.js';

import {
  loadSigningKey,
  toVerificationKey,
} from '../utils/signing-key.util.js';

import { loadVerificationKey } from '../utils/verification-key.util.js';

import type { SigningKeyProvider } from './signing-key.provider.js';

function readKeyFile(path: string, errorMessage: string): string {
  if (typeof path !== 'string' || path.trim().length === 0) {
    throw new Error(errorMessage);
  }

  try {
    return readFileSync(path, 'utf8');
  } catch {
    throw new Error(errorMessage);
  }
}

export class KeyRingSigningKeyProvider implements SigningKeyProvider {
  private readonly activeSigningKey: SigningKey;

  private readonly verificationKeyMap: ReadonlyMap<string, VerificationKey>;

  private readonly verificationKeys: readonly VerificationKey[];

  constructor(options: SigningKeyRingOptions) {
    if (
      options.additionalVerificationKeys.length + 1 >
      JWKS_POLICY.maximumPublishedKeys
    ) {
      throw new Error('Signing key ring exceeds maximum key count');
    }

    const privateKeyPem = readKeyFile(
      options.activePrivateKeyPath,
      'Unable to load active private signing key',
    );

    const publicKeyPem =
      options.activePublicKeyPath === undefined
        ? undefined
        : readKeyFile(
            options.activePublicKeyPath,
            'Unable to load active public verification key',
          );

    this.activeSigningKey = loadSigningKey(privateKeyPem, publicKeyPem);

    const activeVerificationKey = toVerificationKey(this.activeSigningKey);

    const verificationKeyMap = new Map<string, VerificationKey>();

    verificationKeyMap.set(activeVerificationKey.keyId, activeVerificationKey);

    for (const additionalKey of options.additionalVerificationKeys) {
      const pem = readKeyFile(
        additionalKey.publicKeyPath,
        'Unable to load additional verification key',
      );

      const verificationKey = loadVerificationKey(pem);

      if (verificationKeyMap.has(verificationKey.keyId)) {
        throw new Error('Duplicate verification key identifier');
      }

      verificationKeyMap.set(verificationKey.keyId, verificationKey);
    }

    this.verificationKeyMap = verificationKeyMap;

    this.verificationKeys = Object.freeze(
      [...verificationKeyMap.values()].sort((first, second) =>
        first.keyId.localeCompare(second.keyId),
      ),
    );
  }

  getActiveSigningKey(): SigningKey {
    return this.activeSigningKey;
  }

  getVerificationKey(keyId: string): VerificationKey | null {
    return this.verificationKeyMap.get(keyId) ?? null;
  }

  listVerificationKeys(): readonly VerificationKey[] {
    return this.verificationKeys;
  }
}
