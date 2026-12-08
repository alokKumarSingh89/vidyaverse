export function hasRequiredPermissions(
  grantedPermissions: readonly string[],
  requiredPermissions: readonly string[],
): boolean {
  if (
    !Array.isArray(grantedPermissions) ||
    !Array.isArray(requiredPermissions) ||
    requiredPermissions.length === 0
  ) {
    return false;
  }

  const granted = new Set(grantedPermissions);

  return requiredPermissions.every(
    (permission) =>
      typeof permission === 'string' && permission.length > 0 && granted.has(permission),
  );
}
