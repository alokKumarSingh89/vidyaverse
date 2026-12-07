import { BadRequestException } from '@nestjs/common';

import { RoleCode } from '../../../generated/prisma/enums.js';

import { ROLE_MANAGEMENT_ERROR } from '../constants/role-management.constants.js';

import type { RoleManagementActor } from '../types/role-management.types.js';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ROLE_CODES = new Set<string>(Object.values(RoleCode));

export function normalizeResourceIdentifier(value: unknown): string {
  if (
    typeof value !== 'string' ||
    value.length !== 36 ||
    !UUID_PATTERN.test(value)
  ) {
    throw new BadRequestException(ROLE_MANAGEMENT_ERROR.INVALID_IDENTIFIER);
  }

  return value.toLowerCase();
}

export function normalizeRoleManagementActor(
  actor: RoleManagementActor,
): RoleManagementActor {
  return {
    userId: normalizeResourceIdentifier(actor?.userId),

    sessionId: normalizeResourceIdentifier(actor?.sessionId),
  };
}

export function assertValidRoleCode(value: unknown): asserts value is RoleCode {
  if (typeof value !== 'string' || !ROLE_CODES.has(value)) {
    throw new BadRequestException('Invalid role code');
  }
}
