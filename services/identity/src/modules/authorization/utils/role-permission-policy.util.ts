import { BadRequestException, ForbiddenException } from '@nestjs/common';

import { RoleCode } from '../../../generated/prisma/enums.js';

import { IDENTITY_PERMISSION } from '../constants/permission.constants.js';

export const ROLE_PERMISSION_POLICY = Object.freeze({
  maximumPermissions: 500,
  maximumCodeLength: 150,
});

const registeredPermissionCodes: ReadonlySet<string> = new Set(
  Object.values(IDENTITY_PERMISSION),
);

export function assertCanManageRolePermissions(
  actorRoles: readonly RoleCode[],
  targetRole: RoleCode,
): void {
  if (!actorRoles.includes(RoleCode.SUPER_ADMIN)) {
    throw new ForbiddenException(
      'Only super administrators can manage role permissions',
    );
  }

  if (targetRole === RoleCode.SUPER_ADMIN) {
    throw new ForbiddenException(
      'Super administrator permissions are protected',
    );
  }
}

export function normalizePermissionCodes(codes: readonly string[]): string[] {
  if (
    !Array.isArray(codes) ||
    codes.length > ROLE_PERMISSION_POLICY.maximumPermissions
  ) {
    throw new BadRequestException('Invalid permission collection');
  }

  const normalized = new Set<string>();

  for (const code of codes) {
    if (
      typeof code !== 'string' ||
      code.length > ROLE_PERMISSION_POLICY.maximumCodeLength ||
      !/^[a-z][a-z0-9._:-]*$/.test(code)
    ) {
      throw new BadRequestException('Invalid permission code');
    }

    if (normalized.has(code)) {
      throw new BadRequestException('Duplicate permission code');
    }

    normalized.add(code);
  }

  return [...normalized].sort();
}

export function assertRegisteredPermissionCodes(
  codes: readonly string[],
): void {
  const normalized = normalizePermissionCodes(codes);

  const hasUnregisteredPermission = normalized.some(
    (code) => !registeredPermissionCodes.has(code),
  );

  if (hasUnregisteredPermission) {
    throw new BadRequestException('One or more permissions are not registered');
  }
}
