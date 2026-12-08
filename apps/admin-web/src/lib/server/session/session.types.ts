export interface TokenBundle {
  readonly accessToken: string;
  readonly expiresIn: number;
  readonly refreshToken: string;
  readonly refreshTokenExpiresAt: number;
}

export interface LoginTokenBundle extends TokenBundle {
  readonly absoluteExpiresAt: number;
}

export interface StoredAdminSession {
  readonly accessToken: string;
  readonly accessExpiresAt: number;
  readonly refreshToken: string;
  readonly refreshExpiresAt: number;
  readonly absoluteExpiresAt: number;
  readonly userId: string;
  readonly identitySessionId: string;
}
