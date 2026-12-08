import { UnauthorizedException } from '@nestjs/common';

import type {
  AuthenticatedPrincipal,
  AuthenticatedRequest,
} from '../types/authenticated-principal.types.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function requireAuthenticatedPrincipal(
  request: AuthenticatedRequest,
): AuthenticatedPrincipal {
  const principal = request.principal;

  if (
    !principal ||
    typeof principal.userId !== 'string' ||
    !UUID_PATTERN.test(principal.userId) ||
    typeof principal.sessionId !== 'string' ||
    !UUID_PATTERN.test(principal.sessionId) ||
    !Array.isArray(principal.permissions) ||
    !principal.permissions.every(
      (permission) => typeof permission === 'string' && permission.length > 0,
    )
  ) {
    throw new UnauthorizedException('Authentication required');
  }

  return principal;
}
