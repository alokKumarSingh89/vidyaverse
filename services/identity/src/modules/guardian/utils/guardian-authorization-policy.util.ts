import { ForbiddenException, UnauthorizedException } from '@nestjs/common';

import {
  GuardianChildRelationshipStatus,
  RoleCode,
  UserStatus,
} from '../../../generated/prisma/enums.js';

import {
  GUARDIAN_OPERATION_PERMISSION,
  type GuardianOperation,
} from '../constants/guardian-permissions.constants.js';

export interface GuardianAuthorizationContext {
  readonly status: UserStatus;
  readonly deletedAt: Date | null;
  readonly emailVerifiedAt: Date | null;
  readonly hasCredential: boolean;
  readonly hasActiveSession: boolean;
  readonly roles: readonly RoleCode[];
  readonly permissions: readonly string[];
}

export interface GuardianRelationshipContext {
  readonly guardianUserId: string;
  readonly childUserId: string;
  readonly status: GuardianChildRelationshipStatus;
  readonly endedAt: Date | null;
}

export function assertGuardianOperation(
  context: GuardianAuthorizationContext,
  operation: GuardianOperation,
): void {
  if (
    context.status !== UserStatus.ACTIVE ||
    context.deletedAt !== null ||
    context.emailVerifiedAt === null ||
    !context.hasCredential ||
    !context.hasActiveSession
  ) {
    throw new UnauthorizedException('Guardian authentication is not active');
  }

  if (!context.roles.includes(RoleCode.PARENT)) {
    throw new ForbiddenException('Guardian role is required');
  }

  const permission = GUARDIAN_OPERATION_PERMISSION[operation];

  if (!permission || !context.permissions.includes(permission)) {
    throw new ForbiddenException('Guardian operation is not permitted');
  }
}

export function hasActiveGuardianRelationship(
  guardianUserId: string,
  childUserId: string,
  relationship: GuardianRelationshipContext | null,
): boolean {
  return (
    guardianUserId !== childUserId &&
    relationship !== null &&
    relationship.guardianUserId === guardianUserId &&
    relationship.childUserId === childUserId &&
    relationship.status === GuardianChildRelationshipStatus.ACTIVE &&
    relationship.endedAt === null
  );
}
