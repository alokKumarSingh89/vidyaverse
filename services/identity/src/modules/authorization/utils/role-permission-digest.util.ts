import { createHash } from 'node:crypto';

import type { RoleCode } from '../../../generated/prisma/enums.js';

import { normalizePermissionCodes } from './role-permission-policy.util.js';

export function createRolePermissionDigest(
  roleCode: RoleCode,
  expectedPermissions: readonly string[],
  permissions: readonly string[],
): string {
  const canonical = JSON.stringify({
    version: 1,
    operation: 'UPDATE_ROLE_PERMISSIONS',
    roleCode,
    expectedPermissions:
      normalizePermissionCodes(expectedPermissions),
    permissions:
      normalizePermissionCodes(permissions),
  });

  return createHash('sha256')
    .update(canonical, 'utf8')
    .digest('hex');
}
