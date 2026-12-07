import { AUTHORIZATION_MATCH_MODE } from '../constants/authorization.constants.js';

import type { AuthorizationRequirement } from '../types/authorization.types.js';

export function isValidAuthorizationRequirement(
  requirement: unknown,
): requirement is AuthorizationRequirement {
  if (
    requirement === null ||
    typeof requirement !== 'object' ||
    Array.isArray(requirement)
  ) {
    return false;
  }

  const candidate = requirement as Partial<AuthorizationRequirement>;

  if (
    candidate.mode !== AUTHORIZATION_MATCH_MODE.ALL &&
    candidate.mode !== AUTHORIZATION_MATCH_MODE.ANY
  ) {
    return false;
  }

  if (!Array.isArray(candidate.values) || candidate.values.length === 0) {
    return false;
  }

  for (const value of candidate.values) {
    if (
      typeof value !== 'string' ||
      value.length === 0 ||
      value.length > 150 ||
      value.trim() !== value
    ) {
      return false;
    }
  }

  return true;
}
