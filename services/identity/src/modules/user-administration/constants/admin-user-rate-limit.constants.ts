export const ADMIN_USER_RATE_LIMIT_POLICY = {
  USER_DELETED_LIST: {
    name: 'admin-user-deleted-list',
    limit: 30,
    windowMs: 60_000,
  },

  USER_LIST: {
    name: 'admin-user-list',
    limit: 30,
    windowMs: 60_000,
  },

  USER_READ: {
    name: 'admin-user-read',
    limit: 60,
    windowMs: 60_000,
  },

  USER_SUSPEND: {
    name: 'admin-user-suspend',
    limit: 5,
    windowMs: 60_000,
  },

  USER_REACTIVATE: {
    name: 'admin-user-reactivate',
    limit: 5,
    windowMs: 60_000,
  },

  USER_SESSION_REVOKE: {
    name: 'admin-user-session-revoke',
    limit: 10,
    windowMs: 60_000,
  },
} as const;
