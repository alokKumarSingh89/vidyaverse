import type { RoleCode, UserStatus } from '../../../generated/prisma/enums.js';

export interface LockedUser {
  readonly id: string;

  readonly status: UserStatus;

  readonly emailVerifiedAt: Date | null;
}

export interface LockedSession {
  readonly id: string;
}

export interface TransactionAuthorizationSnapshot {
  readonly roles: readonly RoleCode[];

  readonly permissions: readonly string[];
}

export interface RoleAuthorizationRecord {
  readonly roleCode: RoleCode;

  readonly permissionCode: string | null;
}

export interface RoleManagementContext {
  readonly actor: LockedUser;

  readonly target: LockedUser;

  readonly actorAuthorization: TransactionAuthorizationSnapshot;

  readonly targetAuthorization: TransactionAuthorizationSnapshot;
}
