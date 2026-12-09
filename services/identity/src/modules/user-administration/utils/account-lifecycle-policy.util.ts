import { canManagePermissionBoundary } from '../../authorization/utils/effective-permission-policy.util.js';

import type { EffectiveAuthorization } from '../../authorization/utils/effective-permission-policy.util.js';

import { ConflictException, ForbiddenException } from '@nestjs/common';

import { RoleCode, UserStatus } from '../../../generated/prisma/enums.js';

import { USER_ADMINISTRATION_ERROR } from '../constants/user-administration.constants.js';

export function assertAccountLifecycleTarget(
  actorUserId: string,
  targetUserId: string,
  actorRoles: readonly RoleCode[],
  targetRoles: readonly RoleCode[],
): void {
  if (actorUserId.toLowerCase() === targetUserId.toLowerCase()) {
    throw new ForbiddenException(USER_ADMINISTRATION_ERROR.SELF_MODIFICATION);
  }

  if (actorRoles.includes(RoleCode.SUPER_ADMIN)) {
    return;
  }

  if (!actorRoles.includes(RoleCode.ADMIN)) {
    throw new ForbiddenException(USER_ADMINISTRATION_ERROR.FORBIDDEN);
  }

  const privilegedTarget =
    targetRoles.includes(RoleCode.ADMIN) ||
    targetRoles.includes(RoleCode.SUPER_ADMIN);

  if (privilegedTarget) {
    throw new ForbiddenException(USER_ADMINISTRATION_ERROR.FORBIDDEN);
  }
}

export function resolveSuspensionTransition(
  currentStatus: UserStatus,
): boolean {
  if (currentStatus === UserStatus.SUSPENDED) {
    return false;
  }

  if (currentStatus === UserStatus.ACTIVE) {
    return true;
  }

  throw new ConflictException(
    USER_ADMINISTRATION_ERROR.INVALID_STATUS_TRANSITION,
  );
}

export function assertSuperAdminSuspensionAllowed(
  targetRoles: readonly RoleCode[],
  otherEligibleSuperAdmins: number,
): void {
  if (
    targetRoles.includes(RoleCode.SUPER_ADMIN) &&
    otherEligibleSuperAdmins < 1
  ) {
    throw new ConflictException(USER_ADMINISTRATION_ERROR.LAST_SUPER_ADMIN);
  }
}

export function assertAccountLifecyclePermissionBoundary(
  actor: EffectiveAuthorization,
  target: EffectiveAuthorization,
): void {
  if (!canManagePermissionBoundary(actor, target.permissions)) {
    throw new ForbiddenException(USER_ADMINISTRATION_ERROR.FORBIDDEN);
  }
}
