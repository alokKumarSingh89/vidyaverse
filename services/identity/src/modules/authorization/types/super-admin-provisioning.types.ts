export interface ProvisionSuperAdminInput {
  readonly userId: string;
}

export interface ProvisionSuperAdminResult {
  readonly success: true;

  readonly userId: string;

  readonly changed: boolean;

  readonly revokedSessions: number;
}
