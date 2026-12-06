export interface RefreshInput {
  readonly refreshToken: string;
}

export interface RefreshResult {
  readonly accessToken: string;

  readonly tokenType: 'Bearer';

  readonly expiresIn: number;

  readonly refreshToken: string;

  readonly refreshTokenExpiresAt: string;
}
