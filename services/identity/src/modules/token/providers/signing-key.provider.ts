import type {
  SigningKey,
  VerificationKey,
} from '../types/signing-key.types.js';

export const SIGNING_KEY_PROVIDER = Symbol('VIDYAVERSE_SIGNING_KEY_PROVIDER');

export interface SigningKeyProvider {
  getActiveSigningKey(): SigningKey;

  getVerificationKey(keyId: string): VerificationKey | null;

  listVerificationKeys(): readonly VerificationKey[];
}
