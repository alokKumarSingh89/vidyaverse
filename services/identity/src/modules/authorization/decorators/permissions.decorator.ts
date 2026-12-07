import { SetMetadata } from '@nestjs/common';

import {
  AUTHORIZATION_METADATA,
  AUTHORIZATION_MATCH_MODE,
  AUTHORIZATION_ERROR,
} from '../constants/authorization.constants.js';

import type { IdentityPermission } from '../constants/permission.constants.js';

import type {
  AuthorizationRequirement,
  AuthorizationMatchMode,
} from '../types/authorization.types.js';

function createPermissionsDecorator(
  mode: AuthorizationMatchMode,

  permissions: readonly IdentityPermission[],
) {
  if (
    permissions.length === 0 ||
    permissions.some(
      (permission) =>
        typeof permission !== 'string' || permission.trim().length === 0,
    )
  ) {
    throw new Error(AUTHORIZATION_ERROR.INVALID_REQUIREMENT);
  }

  const requirement: AuthorizationRequirement<IdentityPermission> =
    Object.freeze({
      mode,

      values: Object.freeze([...new Set(permissions)]),
    });

  return SetMetadata(
    AUTHORIZATION_METADATA.PERMISSIONS,

    requirement,
  );
}

export function Permissions(...permissions: IdentityPermission[]) {
  return createPermissionsDecorator(
    AUTHORIZATION_MATCH_MODE.ALL,

    permissions,
  );
}

export function AnyPermission(...permissions: IdentityPermission[]) {
  return createPermissionsDecorator(
    AUTHORIZATION_MATCH_MODE.ANY,

    permissions,
  );
}
