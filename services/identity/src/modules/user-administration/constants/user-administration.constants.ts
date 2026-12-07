export const USER_ADMINISTRATION_POLICY = {
  pagination: {
    defaultLimit: 20,
    maxLimit: 100,
    maxOffset: 10000,
  },

  search: {
    minLength: 2,
    maxLength: 100,
  },

  transaction: {
    maxWaitMs: 5000,
    timeoutMs: 10000,
  },

  suspension: {
    minReasonLength: 10,
    maxReasonLength: 500,
  },
} as const;

export const USER_ADMINISTRATION_ERROR = {
  USER_NOT_FOUND: 'User not found',

  FORBIDDEN: 'Insufficient privileges',

  INVALID_IDENTIFIER: 'Invalid user identifier',

  INVALID_PAGINATION: 'Invalid pagination parameters',

  INVALID_SEARCH: 'Invalid search parameters',

  INVALID_STATUS: 'Invalid user status',

  INVALID_ROLE: 'Invalid user role',

  SELF_MODIFICATION: 'Administrators cannot modify their own account status',

  INVALID_STATUS_TRANSITION: 'Invalid account status transition',

  LAST_SUPER_ADMIN: 'Cannot disable the last eligible super administrator',

  UNAVAILABLE: 'User administration temporarily unavailable',
} as const;
