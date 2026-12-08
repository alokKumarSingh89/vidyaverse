export interface VerifiedAccessToken {
  readonly userId: string;

  readonly sessionId: string;

  readonly tokenId: string;

  readonly issuedAt: number;

  readonly expiresAt: number;
}

export interface IdentityAuthenticationOptions {
  readonly issuer: string;

  readonly audience: string;

  readonly identityBaseUrl: string;

  readonly accessTokenTtlSeconds: number;

  readonly allowInsecureLoopback: boolean;
}

export const IDENTITY_AUTHENTICATION_OPTIONS = Symbol('VIDYAVERSE_IDENTITY_AUTHENTICATION_OPTIONS');
