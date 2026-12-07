import type { RoleCode, UserStatus } from '../../../generated/prisma/enums.js';

export interface UserAdministrationActor {
  readonly userId: string;

  readonly sessionId: string;
}

export interface AdminUserRole {
  readonly code: RoleCode;

  readonly name: string;
}

export interface AdminUserSummary {
  readonly id: string;

  readonly email: string | null;

  readonly displayName: string;

  readonly status: UserStatus;

  readonly emailVerifiedAt: Date | null;

  readonly createdAt: Date;

  readonly updatedAt: Date;

  readonly roles: readonly AdminUserRole[];
}

export interface AdminUserDetails extends AdminUserSummary {
  readonly hasCredential: boolean;
}

export interface AdminUserListQuery {
  readonly search?: string;

  readonly status?: UserStatus;

  readonly role?: RoleCode;

  readonly limit: number;

  readonly offset: number;
}

export interface AdminUserListInput {
  readonly actor: UserAdministrationActor;

  readonly query: AdminUserListQuery;
}

export interface AdminUserDetailsInput {
  readonly actor: UserAdministrationActor;

  readonly targetUserId: string;
}

export interface AdminUserPagination {
  readonly limit: number;

  readonly offset: number;

  readonly total: number;

  readonly hasMore: boolean;
}

export interface AdminUserListResult {
  readonly items: readonly AdminUserSummary[];

  readonly pagination: AdminUserPagination;
}
