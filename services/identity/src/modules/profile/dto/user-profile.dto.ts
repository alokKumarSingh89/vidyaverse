export interface UserProfileDto {
  readonly id: string;

  readonly email: string | null;

  readonly displayName: string;

  readonly emailVerified: boolean;

  readonly createdAt: string;
}

export interface CurrentSessionDto {
  readonly id: string;

  readonly deviceId: string;

  readonly authenticatedAt: string;

  readonly lastActivityAt: string;

  readonly expiresAt: string;

  readonly absoluteExpiresAt: string;
}

export interface CurrentUserResponseDto {
  readonly user: UserProfileDto;

  readonly session: CurrentSessionDto;
}
