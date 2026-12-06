export interface GeneratedPasswordResetToken {
  readonly token: string;

  readonly tokenHash: string;
}

export interface PasswordResetTokenExpirationInput {
  readonly now: Date;
}

export interface ForgotPasswordInput {
  readonly email: string;
}

export interface ForgotPasswordResult {
  readonly message: string;
}

export interface ResetPasswordInput {
  readonly token: string;

  readonly newPassword: string;
}

export interface ResetPasswordResult {
  readonly success: true;

  readonly requiresReauthentication: true;
}
