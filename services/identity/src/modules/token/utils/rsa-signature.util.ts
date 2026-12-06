import {
  constants,
  generateKeyPairSync,
  sign,
  verify,
  type KeyObject,
} from 'node:crypto';

import { TOKEN_POLICY } from '../constants/token.constants.js';

import type { RsaKeyPair } from '../types/signing-key.types.js';

function assertRsaKey(
  key: KeyObject,
  expectedType: 'private' | 'public',
): void {
  if (key.type !== expectedType) {
    throw new TypeError(`Expected an RSA ${expectedType} key`);
  }

  if (key.asymmetricKeyType !== 'rsa') {
    throw new TypeError('Unsupported asymmetric key type');
  }

  const modulusLength = key.asymmetricKeyDetails?.modulusLength;

  if (
    modulusLength === undefined ||
    modulusLength < TOKEN_POLICY.minimumRsaModulusLength
  ) {
    throw new RangeError('RSA key does not meet minimum security requirements');
  }
}

/**
 * Generate an ephemeral RSA key pair for
 * cryptography demonstrations and tests.
 *
 * Do not call this for every request or
 * independently on every production replica.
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
  assertRsaKey(privateKey, 'private');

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
  assertRsaKey(publicKey, 'public');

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
