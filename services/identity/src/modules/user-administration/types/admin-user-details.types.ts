import type { AdminUserDetails } from './user-administration.types.js';

export interface AdminUserSessionSummary {
  readonly total: number;
  readonly active: number;
  readonly revoked: number;
  readonly expired: number;
}

export interface AdminUserDeviceSummary {
  readonly total: number;
  readonly active: number;
  readonly revoked: number;
}

export interface AdminUserDetailsResult extends AdminUserDetails {
  readonly sessions: AdminUserSessionSummary | null;

  readonly devices: AdminUserDeviceSummary | null;
}
