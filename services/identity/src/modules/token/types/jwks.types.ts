import type { AccessTokenOptions } from './access-token.types.js';

export interface PublicRsaJwk {
  readonly kty: 'RSA';

  readonly kid: string;

  readonly use: 'sig';

  readonly alg: 'RS256';

  readonly n: string;

  readonly e: string;
}

export interface PublicJwks {
  readonly keys: readonly PublicRsaJwk[];
}

export interface JwksDocument {
  readonly body: PublicJwks;

  readonly etag: string;
}

export const REMOTE_TOKEN_VERIFIER_OPTIONS = Symbol(
  'VIDYAVERSE_REMOTE_TOKEN_VERIFIER_OPTIONS',
);

export interface RemoteTokenVerifierOptions extends AccessTokenOptions {
  readonly jwksUrl: string;

  readonly allowInsecureLoopback?: boolean;
}
