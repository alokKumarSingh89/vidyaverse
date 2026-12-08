export interface AuthenticatedPrincipal {
  readonly userId: string;

  readonly sessionId: string;

  readonly permissions: readonly string[];
}

export interface AuthenticatedRequest {
  readonly principal?: AuthenticatedPrincipal;
}
