import { AUTHORIZATION_MATCH_MODE } from '../constants/authorization.constants.js';

import type {
  AuthorizationRequirement,
  AuthorizationSnapshot,
  AuthorizationPolicy,
} from '../types/authorization.types.js';

export function matchesRequirement(
  grantedValues: readonly string[],

  requirement: AuthorizationRequirement,
): boolean {
  if (
    !Array.isArray(requirement.values) ||
    requirement.values.length === 0 ||
    requirement.values.some(
      (value) => typeof value !== 'string' || value.trim().length === 0,
    )
  ) {
    return false;
  }

  const granted = new Set(grantedValues);

  switch (requirement.mode) {
    case AUTHORIZATION_MATCH_MODE.ALL:
      return requirement.values.every((value) => granted.has(value));

    case AUTHORIZATION_MATCH_MODE.ANY:
      return requirement.values.some((value) => granted.has(value));

    default:
      return false;
  }
}

export function satisfiesAuthorizationPolicy(
  snapshot: AuthorizationSnapshot,

  policy: AuthorizationPolicy,
): boolean {
  if (
    policy.roles !== undefined &&
    !matchesRequirement(snapshot.roles, policy.roles)
  ) {
    return false;
  }

  if (
    policy.permissions !== undefined &&
    !matchesRequirement(snapshot.permissions, policy.permissions)
  ) {
    return false;
  }

  return true;
}
