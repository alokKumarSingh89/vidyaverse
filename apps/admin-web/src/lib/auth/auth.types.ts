export interface AdminPrincipal {
  readonly userId: string;
  readonly sessionId: string;
  readonly permissions: readonly string[];
}

export interface LoginInput {
  readonly email: string;
  readonly password: string;
}

export interface AccessSession {
  readonly accessToken: string;
  readonly expiresIn: number;
}
