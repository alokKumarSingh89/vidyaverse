export const IDENTITY_PERMISSION = {
  PROFILE_READ_SELF: 'profile.read.self',

  PROFILE_UPDATE_SELF: 'profile.update.self',

  LEARNING_ACCESS: 'learning.access',

  GUARDIAN_CHILDREN_READ: 'guardian.children.read',

  GUARDIAN_CHILDREN_MANAGE: 'guardian.children.manage',

  USER_READ: 'identity.user.read',

  USER_LIST: 'identity.user.list',

  USER_SUSPEND: 'identity.user.suspend',

  USER_REACTIVATE: 'identity.user.reactivate',

  SESSION_READ: 'identity.session.read',

  SESSION_REVOKE: 'identity.session.revoke',

  ROLE_READ: 'identity.role.read',

  ROLE_ASSIGN: 'identity.role.assign',

  ROLE_REVOKE: 'identity.role.revoke',

  PERMISSION_READ: 'identity.permission.read',

  AUDIT_READ: 'identity.audit.read',
} as const;

export type IdentityPermission =
  (typeof IDENTITY_PERMISSION)[keyof typeof IDENTITY_PERMISSION];
