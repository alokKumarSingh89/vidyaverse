import type { RoleCode } from '../../../generated/prisma/enums.js';

export interface RoleManagementActor {
  readonly userId: string;

  readonly sessionId: string;
}

export interface AssignRoleInput {
  readonly authorization: string;

  readonly actor: RoleManagementActor;

  readonly targetUserId: string;

  readonly roleCode: RoleCode;
}

export interface RevokeRoleInput {
  readonly authorization: string;

  readonly actor: RoleManagementActor;

  readonly targetUserId: string;

  readonly roleCode: RoleCode;
}

export interface ListUserRolesInput {
  readonly actor: RoleManagementActor;

  readonly targetUserId: string;
}

export interface AssignedRole {
  readonly code: RoleCode;

  readonly name: string;

  readonly assignedAt: Date;
}

export interface UserRolesResult {
  readonly userId: string;

  readonly roles: readonly AssignedRole[];
}

export interface RoleMutationResult {
  readonly success: true;

  readonly userId: string;

  readonly roleCode: RoleCode;

  readonly changed: boolean;

  readonly revokedSessions: number;
}
