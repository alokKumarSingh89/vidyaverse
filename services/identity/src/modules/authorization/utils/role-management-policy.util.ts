import { RoleCode } from '../../../generated/prisma/enums.js';

import { ROLE_MANAGEMENT_POLICY } from '../constants/role-management.constants.js';

export function isAdministrativeRole(role: RoleCode): boolean {
  return role === RoleCode.ADMIN || role === RoleCode.SUPER_ADMIN;
}

export function canManageRole(
  actorRoles: readonly RoleCode[],

  targetRole: RoleCode,
): boolean {
  if (actorRoles.includes(RoleCode.SUPER_ADMIN)) {
    const manageableRoles: readonly RoleCode[] =
      ROLE_MANAGEMENT_POLICY.superAdministratorManageableRoles;

    return manageableRoles.includes(targetRole);
  }

  if (actorRoles.includes(RoleCode.ADMIN)) {
    const manageableRoles: readonly RoleCode[] =
      ROLE_MANAGEMENT_POLICY.administratorManageableRoles;

    return manageableRoles.includes(targetRole);
  }

  return false;
}

export function canManageTarget(
  actorRoles: readonly RoleCode[],

  targetRoles: readonly RoleCode[],
): boolean {
  if (actorRoles.includes(RoleCode.SUPER_ADMIN)) {
    return true;
  }

  if (!actorRoles.includes(RoleCode.ADMIN)) {
    return false;
  }

  return !targetRoles.some(isAdministrativeRole);
}

export function isSelfModification(
  actorUserId: string,

  targetUserId: string,
): boolean {
  return actorUserId.toLowerCase() === targetUserId.toLowerCase();
}
