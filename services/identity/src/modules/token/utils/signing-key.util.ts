import {
  createHash,
  createPrivateKey,
  createPublicKey,
  type KeyObject,
} from 'node:crypto';

import { TOKEN_POLICY } from '../constants/token.constants.js';

import type {
  SigningKey,
  VerificationKey,
} from '../types/signing-key.types.js';

export interface PublicRsaJwk {
  readonly kty: 'RSA';

  readonly n: string;

  readonly e: string;
}

export function assertValidRsaKey(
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

export function exportPublicRsaJwk(publicKey: KeyObject): PublicRsaJwk {
  assertValidRsaKey(publicKey, 'public');

  const jwk = publicKey.export({
    format: 'jwk',
  });

  if (
    jwk.kty !== 'RSA' ||
    typeof jwk.n !== 'string' ||
    jwk.n.length === 0 ||
    typeof jwk.e !== 'string' ||
    jwk.e.length === 0
  ) {
    throw new Error('Invalid RSA public key representation');
  }

  // Explicitly allowlist public parameters.
  return {
    kty: 'RSA',
    n: jwk.n,
    e: jwk.e,
  };
}

export function calculateKeyId(publicKey: KeyObject): string {
  const jwk = exportPublicRsaJwk(publicKey);

  // RFC 7638 requires lexicographic ordering
  // of the required JWK members.
  const canonicalJwk = JSON.stringify({
    e: jwk.e,
    kty: jwk.kty,
    n: jwk.n,
  });

  return createHash('sha256').update(canonicalJwk, 'utf8').digest('base64url');
}

export function loadSigningKey(
  privateKeyPem: string,
  publicKeyPem?: string,
): SigningKey {
  let privateKey: KeyObject;

  try {
    privateKey = createPrivateKey({
      key: privateKeyPem,
      format: 'pem',
    });
  } catch {
    throw new Error('Invalid private signing key PEM');
  }

  assertValidRsaKey(privateKey, 'private');

  const derivedPublicKey = createPublicKey(privateKey);

  assertValidRsaKey(derivedPublicKey, 'public');

  if (publicKeyPem !== undefined) {
    let suppliedPublicKey: KeyObject;

    // createPublicKey can derive a public key
    // from private PEM input. Reject that input
    // explicitly at this public-key boundary.
    if (!publicKeyPem.trim().startsWith('-----BEGIN PUBLIC KEY-----')) {
      throw new Error('Invalid public verification key PEM');
    }

    try {
      suppliedPublicKey = createPublicKey({
        key: publicKeyPem,
        format: 'pem',
      });
    } catch {
      throw new Error('Invalid public verification key PEM');
    }

    assertValidRsaKey(suppliedPublicKey, 'public');

    const expected = derivedPublicKey.export({
      type: 'spki',
      format: 'der',
    });

    const supplied = suppliedPublicKey.export({
      type: 'spki',
      format: 'der',
    });

    if (!expected.equals(supplied)) {
      throw new Error('RSA signing key pair mismatch');
    }
  }

  return Object.freeze({
    keyId: calculateKeyId(derivedPublicKey),

    algorithm: TOKEN_POLICY.algorithm,

    privateKey,

    publicKey: derivedPublicKey,
  });
}

export function toVerificationKey(signingKey: SigningKey): VerificationKey {
  return Object.freeze({
    keyId: signingKey.keyId,

    algorithm: signingKey.algorithm,

    publicKey: signingKey.publicKey,
  });
}
