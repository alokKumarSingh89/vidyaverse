import {
  PERMISSION_CATALOG,
  ROLE_CATALOG,
  type PermissionDefinition,
  type RoleDefinition,
} from '../constants/authorization-catalog.constants.js';

import { IDENTITY_PERMISSION } from '../constants/permission.constants.js';

import { IDENTITY_ROLE } from '../constants/role.constants.js';

export function validateAuthorizationCatalog(
  permissions: readonly PermissionDefinition[] = PERMISSION_CATALOG,

  roles: readonly RoleDefinition[] = ROLE_CATALOG,
): void {
  const permissionCodes = new Set<string>();

  const knownPermissionCodes = new Set<string>(
    Object.values(IDENTITY_PERMISSION),
  );

  for (const permission of permissions) {
    if (!knownPermissionCodes.has(permission.code)) {
      throw new Error(`Unknown permission code: ${permission.code}`);
    }

    if (permissionCodes.has(permission.code)) {
      throw new Error(`Duplicate permission code: ${permission.code}`);
    }

    if (
      permission.code.length > 150 ||
      permission.name.trim().length === 0 ||
      permission.name.length > 100
    ) {
      throw new Error(`Invalid permission definition: ${permission.code}`);
    }

    permissionCodes.add(permission.code);
  }

  for (const code of knownPermissionCodes) {
    if (!permissionCodes.has(code)) {
      throw new Error(`Missing permission definition: ${code}`);
    }
  }

  const roleCodes = new Set<string>();

  const knownRoleCodes = new Set<string>(Object.values(IDENTITY_ROLE));

  for (const role of roles) {
    if (!knownRoleCodes.has(role.code)) {
      throw new Error(`Unknown role code: ${role.code}`);
    }

    if (roleCodes.has(role.code)) {
      throw new Error(`Duplicate role code: ${role.code}`);
    }

    if (
      role.name.trim().length === 0 ||
      role.name.length > 100 ||
      role.description.trim().length === 0
    ) {
      throw new Error(`Invalid role definition: ${role.code}`);
    }

    roleCodes.add(role.code);

    const grants = new Set<string>();

    for (const code of role.permissions) {
      if (!permissionCodes.has(code)) {
        throw new Error(`Unknown permission ${code} for role ${role.code}`);
      }

      if (grants.has(code)) {
        throw new Error(`Duplicate permission ${code} for role ${role.code}`);
      }

      grants.add(code);
    }
  }

  for (const code of knownRoleCodes) {
    if (!roleCodes.has(code)) {
      throw new Error(`Missing role definition: ${code}`);
    }
  }
}
