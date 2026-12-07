export const ADMIN_RATE_LIMIT_METADATA =
  'identity:authorization:admin-rate-limit';

export interface AdminRateLimitPolicy {
  readonly name: string;
  readonly limit: number;
  readonly windowMs: number;
}

export const ADMIN_RATE_LIMIT_POLICY = {
  ROLE_READ: {
    name: 'admin-role-read',
    limit: 60,
    windowMs: 60_000,
  },

  ROLE_ASSIGN: {
    name: 'admin-role-assign',
    limit: 10,
    windowMs: 60_000,
  },

  ROLE_REVOKE: {
    name: 'admin-role-revoke',
    limit: 10,
    windowMs: 60_000,
  },

  AUDIT_READ: {
    name: 'admin-audit-read',
    limit: 30,
    windowMs: 60_000,
  },
} as const satisfies Record<string, AdminRateLimitPolicy>;
