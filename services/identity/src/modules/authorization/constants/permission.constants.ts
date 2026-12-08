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

  CURRICULUM_READ: 'curriculum.read',
  CURRICULUM_CREATE: 'curriculum.create',
  CURRICULUM_UPDATE: 'curriculum.update',
  CURRICULUM_CLONE: 'curriculum.clone',
  CURRICULUM_SUBMIT_FOR_REVIEW: 'curriculum.review.submit',
  CURRICULUM_APPROVE: 'curriculum.approve',
  CURRICULUM_REQUEST_CHANGES: 'curriculum.changes.request',
  CURRICULUM_REOPEN_DRAFT: 'curriculum.draft.reopen',
  CURRICULUM_PUBLISH: 'curriculum.publish',
  CURRICULUM_ARCHIVE: 'curriculum.archive',
  CURRICULUM_AUDIT_READ: 'curriculum.audit.read',
} as const;

export type IdentityPermission =
  (typeof IDENTITY_PERMISSION)[keyof typeof IDENTITY_PERMISSION];
