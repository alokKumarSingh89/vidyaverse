import type { KeyObject } from 'node:crypto';

import { TOKEN_POLICY } from '../constants/token.constants.js';

import type { PublicRsaJwk } from '../types/jwks.types.js';

import { calculateKeyId } from './signing-key.util.js';

export function toPublicRsaJwk(publicKey: KeyObject): PublicRsaJwk {
  if (publicKey.type !== 'public') {
    throw new Error('Only public keys can be published');
  }

  if (publicKey.asymmetricKeyType !== 'rsa') {
    throw new Error('Unsupported public key type');
  }

  const modulusLength = publicKey.asymmetricKeyDetails?.modulusLength;

  if (
    typeof modulusLength !== 'number' ||
    modulusLength < TOKEN_POLICY.minimumRsaModulusLength
  ) {
    throw new Error('RSA public key does not meet security policy');
  }

  const exported = publicKey.export({
    format: 'jwk',
  });

  if (
    exported.kty !== 'RSA' ||
    typeof exported.n !== 'string' ||
    typeof exported.e !== 'string' ||
    exported.n.length === 0 ||
    exported.e.length === 0
  ) {
    throw new Error('Invalid RSA public key representation');
  }

  return Object.freeze({
    kty: 'RSA',

    kid: calculateKeyId(publicKey),

    use: 'sig',

    alg: TOKEN_POLICY.algorithm,

    n: exported.n,

    e: exported.e,
  });
}
