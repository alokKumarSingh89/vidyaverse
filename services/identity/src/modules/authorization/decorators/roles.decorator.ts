import { SetMetadata } from '@nestjs/common';

import {
  AUTHORIZATION_METADATA,
  AUTHORIZATION_MATCH_MODE,
  AUTHORIZATION_ERROR,
} from '../constants/authorization.constants.js';

import type { IdentityRole } from '../constants/role.constants.js';

import type {
  AuthorizationRequirement,
  AuthorizationMatchMode,
} from '../types/authorization.types.js';

function createRolesDecorator(
  mode: AuthorizationMatchMode,

  roles: readonly IdentityRole[],
) {
  if (
    roles.length === 0 ||
    roles.some((role) => typeof role !== 'string' || role.trim().length === 0)
  ) {
    throw new Error(AUTHORIZATION_ERROR.INVALID_REQUIREMENT);
  }

  const requirement: AuthorizationRequirement<IdentityRole> = Object.freeze({
    mode,

    values: Object.freeze([...new Set(roles)]),
  });

  return SetMetadata(
    AUTHORIZATION_METADATA.ROLES,

    requirement,
  );
}

export function Roles(...roles: IdentityRole[]) {
  return createRolesDecorator(
    AUTHORIZATION_MATCH_MODE.ANY,

    roles,
  );
}

export function AllRoles(...roles: IdentityRole[]) {
  return createRolesDecorator(
    AUTHORIZATION_MATCH_MODE.ALL,

    roles,
  );
}
