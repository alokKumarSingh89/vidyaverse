export interface RolePermissionChange {
  readonly roleCode: string;
  readonly expectedPermissions: readonly string[];
  readonly permissions: readonly string[];
}

export interface RolePermissionChallengeInput
  extends RolePermissionChange {
  readonly password: string;
}

export interface RolePermissionVerificationInput
  extends RolePermissionChange {
  readonly challengeId: string;
  readonly otp: string;
}

export interface RolePermissionChallenge {
  readonly challengeId: string;
  readonly expiresAt: string;
}

export interface RolePermissionResult {
  readonly roleCode: string;
  readonly changed: boolean;
  readonly permissions: readonly string[];
  readonly added: readonly string[];
  readonly removed: readonly string[];
  readonly affectedUsers: number;
  readonly revokedSessions: number;
}

export interface EditablePermission {
  readonly code: string;
  readonly name: string;
  readonly description: string | null;
}
