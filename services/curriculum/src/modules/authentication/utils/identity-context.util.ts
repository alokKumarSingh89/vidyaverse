import { ServiceUnavailableException } from '@nestjs/common';

import {
  AUTHENTICATION_ERROR,
  AUTHENTICATION_POLICY,
} from '../constants/authentication.constants.js';

import type { AuthenticatedPrincipal } from '../../authorization/types/authenticated-principal.types.js';

import type { VerifiedAccessToken } from '../types/access-token.types.js';

export function validateIdentityContext(
  input: unknown,
  token: VerifiedAccessToken,
): AuthenticatedPrincipal {
  const unavailable = () => new ServiceUnavailableException(AUTHENTICATION_ERROR.UNAVAILABLE);

  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw unavailable();
  }

  const context = input as Record<string, unknown>;

  if (
    typeof context.userId !== 'string' ||
    context.userId.toLowerCase() !== token.userId ||
    typeof context.sessionId !== 'string' ||
    context.sessionId.toLowerCase() !== token.sessionId ||
    !Array.isArray(context.permissions) ||
    context.permissions.length > AUTHENTICATION_POLICY.maximumPermissions
  ) {
    throw unavailable();
  }

  const permissions: string[] = [];

  for (const permission of context.permissions) {
    if (
      typeof permission !== 'string' ||
      permission.length === 0 ||
      permission.length > AUTHENTICATION_POLICY.maximumPermissionLength ||
      !/^[a-z][a-z0-9._:-]*$/.test(permission)
    ) {
      throw unavailable();
    }

    permissions.push(permission);
  }

  return Object.freeze({
    userId: token.userId,

    sessionId: token.sessionId,

    permissions: Object.freeze([...new Set(permissions)].sort()),
  });
}
