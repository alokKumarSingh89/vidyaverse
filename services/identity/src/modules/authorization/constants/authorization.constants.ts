export const AUTHORIZATION_METADATA = {
  ROLES: 'identity:authorization:roles',

  PERMISSIONS: 'identity:authorization:permissions',
} as const;

export const AUTHORIZATION_MATCH_MODE = {
  ALL: 'ALL',

  ANY: 'ANY',
} as const;

export const AUTHORIZATION_ERROR = {
  FORBIDDEN: 'Insufficient privileges',

  UNAUTHENTICATED: 'Authentication required',

  UNAVAILABLE: 'Authorization temporarily unavailable',

  INVALID_REQUIREMENT: 'Invalid authorization requirement',
} as const;
