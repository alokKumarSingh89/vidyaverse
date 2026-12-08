export const USER_STATUSES = [
  'PENDING_VERIFICATION',
  'ACTIVE',
  'SUSPENDED',
  'DEACTIVATED',
] as const;

export const USER_ROLES = [
  'STUDENT',
  'PARENT',
  'ADMIN',
  'CONTENT_MANAGER',
  'EXAM_MANAGER',
  'CONTENT_REVIEWER',
  'SUPPORT_AGENT',
  'SUPER_ADMIN',
] as const;

export type UserStatus = (typeof USER_STATUSES)[number];

export type UserRoleCode = (typeof USER_ROLES)[number];

export interface AdminUserRole {
  readonly code: UserRoleCode;
  readonly name: string;
}

export interface AdminUserSummary {
  readonly id: string;
  readonly email: string | null;
  readonly displayName: string;
  readonly status: UserStatus;
  readonly emailVerifiedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly roles: readonly AdminUserRole[];
}

export interface AdminUserDetails extends AdminUserSummary {
  readonly hasCredential: boolean;

  readonly sessions: {
    readonly total: number;
    readonly active: number;
    readonly revoked: number;
    readonly expired: number;
  };

  readonly devices: {
    readonly total: number;
    readonly active: number;
    readonly revoked: number;
  };
}

export interface AdminUserQuery {
  readonly search?: string;
  readonly status?: UserStatus;
  readonly role?: UserRoleCode;
  readonly limit: number;
  readonly offset: number;
}

export interface AdminUserPage {
  readonly items: readonly AdminUserSummary[];

  readonly pagination: {
    readonly limit: number;
    readonly offset: number;
    readonly total: number;
    readonly hasMore: boolean;
  };
}

export type AdminUser = AdminUserSummary;
