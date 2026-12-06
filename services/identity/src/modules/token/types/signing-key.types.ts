import type { KeyObject } from 'node:crypto';

import type { TokenAlgorithm } from '../constants/token.constants.js';

export interface RsaKeyPair {
  readonly privateKey: KeyObject;

  readonly publicKey: KeyObject;
}

export interface SigningKey {
  readonly keyId: string;

  readonly algorithm: TokenAlgorithm;

  readonly privateKey: KeyObject;

  readonly publicKey: KeyObject;
}

export type VerificationKey = Pick<
  SigningKey,
  'keyId' | 'algorithm' | 'publicKey'
>;
