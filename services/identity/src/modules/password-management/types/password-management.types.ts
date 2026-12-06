export interface ChangePasswordInput {
  readonly currentPassword: string;

  readonly newPassword: string;
}

export interface ChangePasswordResult {
  readonly success: true;

  readonly revokedSessions: number;

  readonly requiresReauthentication: true;
}
