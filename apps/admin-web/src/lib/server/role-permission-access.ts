import 'server-only';

import {
  ADMIN_PERMISSION,
  canAccessAdmin,
  hasPermission,
} from '@/lib/auth/permissions';

import { isRecord } from '@/lib/auth/validation';

import { getAccessToken } from './session';
import { getAuthenticationContext } from './identity-client';

import {
  readServiceJson,
  serviceRequest,
  ServiceError,
} from './service-client';

export async function canManageRolePermissions(
  token: string,
): Promise<boolean> {
  try {
    const response = await serviceRequest(
      'identity',
      '/api/v1/admin/roles/permission-management/capability',
      {
        token,
      },
    );

    const value = await readServiceJson(response, 8192);

    return isRecord(value) && value.allowed === true;
  } catch (error) {
    if (
      error instanceof ServiceError &&
      [401, 403].includes(error.status)
    ) {
      return false;
    }

    throw error;
  }
}

export async function authorizePermissionManagement(): Promise<string> {
  const token = await getAccessToken();

  if (!token) {
    throw new ServiceError(401);
  }

  const principal = await getAuthenticationContext(token);

  if (
    !canAccessAdmin(principal.permissions) ||
    !hasPermission(
      principal.permissions,
      ADMIN_PERMISSION.ROLE_READ,
    ) ||
    !hasPermission(
      principal.permissions,
      ADMIN_PERMISSION.PERMISSION_READ,
    ) ||
    !(await canManageRolePermissions(token))
  ) {
    throw new ServiceError(403);
  }

  return token;
}
