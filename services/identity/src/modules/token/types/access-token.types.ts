export const ACCESS_TOKEN_OPTIONS = Symbol('VIDYAVERSE_ACCESS_TOKEN_OPTIONS');

export interface AccessTokenOptions {
  readonly issuer: string;
  readonly audience: string;
}

export interface IssueAccessTokenInput {
  readonly userId: string;
  readonly sessionId: string;
}

export interface IssuedAccessToken {
  readonly accessToken: string;
  readonly tokenType: 'Bearer';
  readonly expiresIn: number;
}

export interface AccessTokenClaims {
  readonly sub: string;
  readonly sid: string;
  readonly jti: string;
  readonly iss: string;
  readonly aud: string;
  readonly iat: number;
  readonly exp: number;
}

export interface AuthenticatedPrincipal {
  readonly userId: string;
  readonly sessionId: string;
  readonly tokenId: string;
  readonly issuedAt: number;
  readonly expiresAt: number;
}
