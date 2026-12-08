export const ADMIN_PERMISSION = {
  CURRICULUM_READ: 'curriculum.read',
} as const;

export function hasPermission(permissions: readonly string[], required: string): boolean {
  return required.length > 0 && permissions.includes(required);
}

export function canAccessAdmin(permissions: readonly string[]): boolean {
  return hasPermission(permissions, ADMIN_PERMISSION.CURRICULUM_READ);
}
