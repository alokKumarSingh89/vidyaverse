import 'server-only';

import {
  isRoleCode,
  parsePermissionCatalog,
  parseRole,
  parseRoleCatalog,
} from '@/lib/auth/authorization-catalog.validation';

import {
  readServiceJson,
  serviceRequest,
  ServiceError,
} from './service-client';

async function getCatalogResource<T>(
  token: string,
  path: string,
  parser: (value: unknown) => T | null,
): Promise<T> {
  const response = await serviceRequest(
    'identity',
    path,
    { token },
  );

  const value = await readServiceJson(response);

  const result = parser(value);

  if (result === null) {
    throw new ServiceError(503);
  }

  return result;
}

export function listRoles(token: string) {
  return getCatalogResource(
    token,
    '/api/v1/admin/roles',
    parseRoleCatalog,
  );
}

export async function getRole(
  token: string,
  code: string,
) {
  if (!isRoleCode(code)) {
    throw new ServiceError(404);
  }

  const role = await getCatalogResource(
    token,
    `/api/v1/admin/roles/${encodeURIComponent(code)}`,
    parseRole,
  );

  if (role.code !== code) {
    throw new ServiceError(503);
  }

  return role;
}

export function listPermissions(token: string) {
  return getCatalogResource(
    token,
    '/api/v1/admin/permissions',
    parsePermissionCatalog,
  );
}
