export const ACCOUNT_LIFECYCLE_AUDIT_POLICY = {
  defaultLimit: 20,
  maxLimit: 100,
  maxOffset: 10000,

  rateLimit: {
    name: 'admin-account-lifecycle-audit-read',
    limit: 30,
    windowMs: 60000,
  },
} as const;

export const ACCOUNT_LIFECYCLE_AUDIT_ERROR = {
  INVALID_DATE_RANGE: 'Invalid audit date range',
  INVALID_PAGINATION: 'Invalid audit pagination',
  UNAVAILABLE: 'Account lifecycle audit unavailable',
} as const;
