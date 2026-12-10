import { RoleCode } from '../../../generated/prisma/enums.js';

import { IDENTITY_PERMISSION } from '../constants/permission.constants.js';

export interface EffectiveAuthorization {
  readonly roles: readonly RoleCode[];
  readonly permissions: readonly string[];
}

/**
 * Personal capabilities do not establish administrative rank.
 *
 * New permissions remain protected unless explicitly classified
 * as personal capabilities.
 */
export const PERSONAL_CAPABILITY_PERMISSIONS: readonly string[] = Object.freeze(
  [
    IDENTITY_PERMISSION.PROFILE_READ_SELF,
    IDENTITY_PERMISSION.PROFILE_UPDATE_SELF,
    IDENTITY_PERMISSION.LEARNING_ACCESS,
    IDENTITY_PERMISSION.GUARDIAN_CHILDREN_READ,
    IDENTITY_PERMISSION.GUARDIAN_CHILDREN_MANAGE,
    IDENTITY_PERMISSION.GUARDIAN_CHILDREN_CREATE,
    IDENTITY_PERMISSION.GUARDIAN_CHILDREN_UPDATE,
    IDENTITY_PERMISSION.GUARDIAN_CHILDREN_DELETE,
    IDENTITY_PERMISSION.GUARDIAN_CHILDREN_RESTORE,
    IDENTITY_PERMISSION.GUARDIAN_CHILDREN_DELETED_LIST,
    IDENTITY_PERMISSION.GUARDIAN_CONSENT_READ,
    IDENTITY_PERMISSION.GUARDIAN_CONSENT_DECLARE,
    IDENTITY_PERMISSION.GUARDIAN_CONSENT_WITHDRAW,
    IDENTITY_PERMISSION.GUARDIAN_AUDIT_READ,
  ],
);

const personalCapabilities = new Set(PERSONAL_CAPABILITY_PERMISSIONS);

export function hasPermissionSubset(
  actorPermissions: readonly string[],
  requestedPermissions: readonly string[],
): boolean {
  const allowed = new Set(actorPermissions);

  return requestedPermissions.every((permission) => allowed.has(permission));
}

/**
 * Strict permission delegation.
 *
 * Personal capabilities are not excluded from direct
 * permission delegation.
 */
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

/**
 * Returns permissions that contribute to administrative privilege.
 */
export function getAdministrativePermissions(
  permissions: readonly string[],
): string[] {
  return [...new Set(permissions)]
    .filter((permission) => !personalCapabilities.has(permission))
    .sort();
}

/**
 * Permission boundary for administrative target management
 * and allowlisted role assignment or revocation.
 *
 * Callers must separately enforce operation permissions,
 * protected roles, resource ownership and role allowlists.
 */
export function canManagePermissionBoundary(
  actor: EffectiveAuthorization,
  targetPermissions: readonly string[],
): boolean {
  if (actor.roles.includes(RoleCode.SUPER_ADMIN)) {
    return true;
  }

  if (!actor.roles.includes(RoleCode.ADMIN)) {
    return false;
  }

  return hasPermissionSubset(
    actor.permissions,
    getAdministrativePermissions(targetPermissions),
  );
}

/**
 * Permission codes allowed in administrative visibility queries.
 *
 * Keeps database filtering consistent with the in-memory policy.
 */
export function getManageablePermissionCodes(
  actorPermissions: readonly string[],
): string[] {
  return [
    ...new Set([...actorPermissions, ...PERSONAL_CAPABILITY_PERMISSIONS]),
  ].sort();
}
