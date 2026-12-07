export interface ProvisionSuperAdminInput {
  readonly targetUserId: string;
}

export interface ProvisionSuperAdminResult {
  readonly success: true;

  readonly userId: string;

  readonly changed: boolean;

  readonly revokedSessions: number;
}
