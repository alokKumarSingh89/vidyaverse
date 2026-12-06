import { readFileSync } from 'node:fs';

import type {
  SigningKey,
  VerificationKey,
} from '../types/signing-key.types.js';

import {
  loadSigningKey,
  toVerificationKey,
} from '../utils/signing-key.util.js';

import type { SigningKeyProvider } from './signing-key.provider.js';

export interface PemSigningKeyOptions {
  readonly privateKeyPath: string;

  readonly publicKeyPath?: string;
}

function readPemFile(filePath: string, errorMessage: string): string {
  if (typeof filePath !== 'string' || filePath.trim().length === 0) {
    throw new Error(errorMessage);
  }

  try {
    return readFileSync(filePath, 'utf8');
  } catch {
    // Avoid leaking filesystem paths or
    // underlying system error details.
    throw new Error(errorMessage);
  }
}

export class PemSigningKeyProvider implements SigningKeyProvider {
  private readonly signingKey: SigningKey;

  private readonly verificationKey: VerificationKey;

  constructor(options: PemSigningKeyOptions) {
    const privateKeyPem = readPemFile(
      options.privateKeyPath,

      'Unable to load private signing key',
    );

    const publicKeyPem =
      options.publicKeyPath === undefined
        ? undefined
        : readPemFile(
            options.publicKeyPath,

            'Unable to load public verification key',
          );

    this.signingKey = loadSigningKey(privateKeyPem, publicKeyPem);

    this.verificationKey = toVerificationKey(this.signingKey);
  }

  getActiveSigningKey(): SigningKey {
    return this.signingKey;
  }

  getVerificationKey(keyId: string): VerificationKey | null {
    if (keyId !== this.verificationKey.keyId) {
      return null;
    }

    return this.verificationKey;
  }

  listVerificationKeys(): readonly VerificationKey[] {
    return Object.freeze([this.verificationKey]);
  }
}
