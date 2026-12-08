export const ADMIN_PERMISSION = {
  CURRICULUM_READ: 'curriculum.read',
  CURRICULUM_CREATE: 'curriculum.create',
  CURRICULUM_UPDATE: 'curriculum.update',
  USER_LIST: 'identity.user.list',
  USER_READ: 'identity.user.read',
  USER_SUSPEND: 'identity.user.suspend',
  USER_REACTIVATE: 'identity.user.reactivate',
  ROLE_READ: 'identity.role.read',
  ROLE_ASSIGN: 'identity.role.assign',
  ROLE_REVOKE: 'identity.role.revoke',
  PERMISSION_READ: 'identity.permission.read',
  SESSION_READ: 'identity.session.read',
  SESSION_REVOKE: 'identity.session.revoke',
  AUDIT_READ: 'identity.audit.read',
} as const;

export function hasPermission(permissions: readonly string[], required: string): boolean {
  return required.length > 0 && permissions.includes(required);
}

export function canAccessAdmin(permissions: readonly string[]): boolean {
  return hasPermission(permissions, ADMIN_PERMISSION.CURRICULUM_READ);
}
