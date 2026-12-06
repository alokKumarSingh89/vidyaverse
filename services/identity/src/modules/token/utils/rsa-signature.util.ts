import {
  constants,
  generateKeyPairSync,
  sign,
  verify,
  type KeyObject,
} from 'node:crypto';

import { TOKEN_POLICY } from '../constants/token.constants.js';

import type { RsaKeyPair } from '../types/signing-key.types.js';

import { assertValidRsaKey } from './signing-key.util.js';

/**
 * Generates ephemeral RSA keys for tests
 * and controlled cryptography demonstrations.
 */
export function generateRsaKeyPair(): RsaKeyPair {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', {
    modulusLength: TOKEN_POLICY.rsaModulusLength,

    publicExponent: 0x10001,
  });

  return {
    privateKey,
    publicKey,
  };
}

export function signRsaSha256(
  message: Uint8Array,
  privateKey: KeyObject,
): Buffer {
  assertValidRsaKey(privateKey, 'private');

  return sign('sha256', message, {
    key: privateKey,

    padding: constants.RSA_PKCS1_PADDING,
  });
}

export function verifyRsaSha256(
  message: Uint8Array,
  signature: Uint8Array,
  publicKey: KeyObject,
): boolean {
  assertValidRsaKey(publicKey, 'public');

  return verify(
    'sha256',
    message,
    {
      key: publicKey,

      padding: constants.RSA_PKCS1_PADDING,
    },
    signature,
  );
}
