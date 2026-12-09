import { RoleCode } from '../../../generated/prisma/enums.js';

export interface EffectiveAuthorization {
  readonly roles: readonly RoleCode[];
  readonly permissions: readonly string[];
}

export function hasPermissionSubset(
  actorPermissions: readonly string[],
  requestedPermissions: readonly string[],
): boolean {
  const allowed = new Set(actorPermissions);

  return requestedPermissions.every((permission) => allowed.has(permission));
}

export function canDelegatePermissions(
  actor: EffectiveAuthorization,
  requestedPermissions: readonly string[],
): boolean {
  if (actor.roles.includes(RoleCode.SUPER_ADMIN)) {
    return true;
  }

  if (!actor.roles.includes(RoleCode.ADMIN)) {
    return false;
  }

  return hasPermissionSubset(actor.permissions, requestedPermissions);
}
