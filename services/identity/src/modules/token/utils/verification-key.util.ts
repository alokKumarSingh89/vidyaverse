import { createPublicKey } from 'node:crypto';

import { TOKEN_POLICY } from '../constants/token.constants.js';

import type { VerificationKey } from '../types/signing-key.types.js';

import { calculateKeyId } from './signing-key.util.js';

export function loadVerificationKey(publicKeyPem: string): VerificationKey {
  if (
    typeof publicKeyPem !== 'string' ||
    !publicKeyPem.trim().startsWith('-----BEGIN PUBLIC KEY-----')
  ) {
    throw new Error('Invalid public verification key PEM');
  }

  let publicKey;

  try {
    publicKey = createPublicKey({
      key: publicKeyPem,
      format: 'pem',
    });
  } catch {
    throw new Error('Invalid public verification key PEM');
  }

  if (publicKey.type !== 'public' || publicKey.asymmetricKeyType !== 'rsa') {
    throw new Error('Unsupported verification key type');
  }

  const modulusLength = publicKey.asymmetricKeyDetails?.modulusLength;

  if (
    modulusLength === undefined ||
    modulusLength < TOKEN_POLICY.minimumRsaModulusLength
  ) {
    throw new Error('RSA verification key does not meet security policy');
  }

  return Object.freeze({
    keyId: calculateKeyId(publicKey),

    algorithm: TOKEN_POLICY.algorithm,

    publicKey,
  });
}
