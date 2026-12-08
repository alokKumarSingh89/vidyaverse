import type { ClientType } from '../../../generated/prisma/enums.js';

export interface VerifyCredentialsInput {
  readonly email: string;

  readonly password: string;
}

export interface VerifiedCredentials {
  readonly authVersion: number;

  readonly userId: string;

  readonly credentialId: string;

  readonly passwordHash: string;

  readonly passwordChangedAt: Date;
}

export interface LoginInput extends VerifyCredentialsInput {
  readonly clientId: string;

  readonly clientType: ClientType;

  readonly deviceName?: string;
}

export interface LoginUser {
  readonly id: string;

  readonly email: string | null;

  readonly displayName: string;
}

export interface LoginSession {
  readonly id: string;

  readonly deviceId: string;

  readonly expiresAt: string;

  readonly absoluteExpiresAt: string;
}

export interface LoginResult {
  readonly user: LoginUser;

  readonly session: LoginSession;

  readonly accessToken: string;

  readonly tokenType: 'Bearer';

  readonly expiresIn: number;

  readonly refreshToken: string;

  readonly refreshTokenExpiresAt: string;
}
