import type { SigningKeyProvider } from './signing-key.provider.js';

import type {
  SigningKey,
  VerificationKey,
} from '../types/signing-key.types.js';

import { TOKEN_POLICY } from '../constants/token.constants.js';

import { generateRsaKeyPair } from '../utils/rsa-signature.util.js';

import {
  calculateKeyId,
  toVerificationKey,
} from '../utils/signing-key.util.js';

export class TestSigningKeyProvider implements SigningKeyProvider {
  private readonly signingKey: SigningKey;

  private readonly verificationKey: VerificationKey;

  private readonly verificationKeys: readonly VerificationKey[];

  constructor() {
    if (process.env.NODE_ENV !== 'test') {
      throw new Error('Test signing keys are restricted to test environments');
    }

    const pair = generateRsaKeyPair();

    this.signingKey = Object.freeze({
      ...pair,

      algorithm: TOKEN_POLICY.algorithm,

      keyId: calculateKeyId(pair.publicKey),
    });

    this.verificationKey = toVerificationKey(this.signingKey);

    this.verificationKeys = Object.freeze([this.verificationKey]);
  }

  getActiveSigningKey(): SigningKey {
    return this.signingKey;
  }

  getVerificationKey(keyId: string): VerificationKey | null {
    return keyId === this.verificationKey.keyId ? this.verificationKey : null;
  }

  listVerificationKeys(): readonly VerificationKey[] {
    return this.verificationKeys;
  }
}
