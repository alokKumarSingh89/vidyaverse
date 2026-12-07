export const IDENTITY_PERMISSION = {
  USER_READ: 'identity:user:read',

  USER_LIST: 'identity:user:list',

  USER_SUSPEND: 'identity:user:suspend',

  USER_REACTIVATE: 'identity:user:reactivate',

  SESSION_READ: 'identity:session:read',

  SESSION_REVOKE: 'identity:session:revoke',

  ROLE_READ: 'identity:role:read',

  ROLE_ASSIGN: 'identity:role:assign',

  ROLE_REVOKE: 'identity:role:revoke',

  PERMISSION_READ: 'identity:permission:read',

  AUDIT_READ: 'identity:audit:read',
} as const;

export type IdentityPermission =
  (typeof IDENTITY_PERMISSION)[keyof typeof IDENTITY_PERMISSION];
