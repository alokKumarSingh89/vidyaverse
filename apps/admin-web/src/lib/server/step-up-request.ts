import 'server-only';

import { canAccessAdmin, hasPermission } from '@/lib/auth/permissions';

import type { RoleOperation } from '@/lib/auth/step-up.validation';

import { authJson } from './auth-request';
import { getAccessToken } from './session';
import { getAuthenticationContext } from './identity-client';
import { ServiceError } from './service-client';

export async function authorizeStepUp(operation: RoleOperation): Promise<string> {
  const token = await getAccessToken();

  if (!token) {
    throw new ServiceError(401);
  }

  const principal = await getAuthenticationContext(token);

  const permission =
    operation.operation === 'ASSIGN_ROLE' ? 'identity.role.assign' : 'identity.role.revoke';

  if (
    !canAccessAdmin(principal.permissions) ||
    !hasPermission(principal.permissions, permission) ||
    principal.userId === operation.targetUserId
  ) {
    throw new ServiceError(403);
  }

  return token;
}

export function stepUpError(error: unknown) {
  if (error instanceof ServiceError) {
    switch (error.status) {
      case 400:
        return authJson({ message: 'Invalid verification request.' }, 400);

      case 401:
        return authJson({ message: 'Authentication or password verification failed.' }, 401);

      case 403:
        return authJson(
          {
            message: 'Verification failed, expired, or this operation is not permitted.',
          },
          403,
        );

      case 404:
        return authJson({ message: 'Requested resource is unavailable.' }, 404);

      case 409:
        return authJson({ message: 'Operation conflicts with the current account state.' }, 409);

      case 429:
        return authJson(
          {
            message: 'Too many verification requests. Please wait before trying again.',
          },
          429,
        );
    }
  }

  return authJson(
    {
      message: 'The request could not be confirmed. Refresh the user details before retrying.',
    },
    503,
  );
}
