export const ADMIN_SESSION_MANAGEMENT_POLICY = {
  defaultLimit: 20,
  maxLimit: 100,
  maxOffset: 10000,

  rateLimit: {
    LIST: {
      name: 'admin-user-session-list',
      limit: 60,
      windowMs: 60000,
    },
    REVOKE: {
      name: 'admin-user-session-revoke',
      limit: 10,
      windowMs: 60000,
    },
    REVOKE_ALL: {
      name: 'admin-user-session-revoke-all',
      limit: 5,
      windowMs: 60000,
    },
  },
} as const;

export const ADMIN_SESSION_MANAGEMENT_ERROR = {
  SESSION_NOT_FOUND: 'Session not found',
  INVALID_PAGINATION: 'Invalid session pagination',
} as const;
