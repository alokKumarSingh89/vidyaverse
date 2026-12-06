export interface GeneratedRefreshToken {
  readonly token: string;

  readonly tokenHash: string;
}

export interface RefreshTokenExpirationInput {
  readonly now: Date;

  readonly sessionExpiresAt: Date;

  readonly sessionAbsoluteExpiresAt: Date;

  readonly familyExpiresAt: Date;
}

export interface InitialRefreshTokenInput {
  readonly userId: string;

  readonly sessionId: string;
}

export interface IssuedRefreshToken {
  readonly refreshToken: string;

  readonly expiresAt: Date;
}

export interface RotateRefreshTokenInput {
  readonly refreshToken: string;
}

export interface RotatedRefreshToken extends IssuedRefreshToken {
  readonly userId: string;

  readonly sessionId: string;
}
