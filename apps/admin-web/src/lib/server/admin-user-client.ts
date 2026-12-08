import 'server-only';

import type { AdminUserQuery, AdminUserPage, AdminUserDetails } from '@/lib/auth/admin-user.types';

import {
  buildAdminUserQuery,
  isUuid,
  parseAdminUserPage,
  parseAdminUserDetails,
} from '@/lib/auth/admin-user.validation';

import { serviceRequest, readServiceJson, ServiceError } from './service-client';

export async function listAdminUsers(token: string, query: AdminUserQuery): Promise<AdminUserPage> {
  const response = await serviceRequest(
    'identity',
    `/api/v1/admin/users?${buildAdminUserQuery(query)}`,
    { token },
  );

  const result = parseAdminUserPage(await readServiceJson(response, 524288));

  if (
    !result ||
    result.pagination.limit !== query.limit ||
    result.pagination.offset !== query.offset
  ) {
    throw new ServiceError(503);
  }

  return result;
}

export async function getAdminUser(token: string, userId: string): Promise<AdminUserDetails> {
  if (!isUuid(userId)) {
    throw new ServiceError(400);
  }

  const response = await serviceRequest('identity', `/api/v1/admin/users/${userId}`, { token });

  const result = parseAdminUserDetails(await readServiceJson(response, 65536));

  if (!result || result.id.toLowerCase() !== userId.toLowerCase()) {
    throw new ServiceError(503);
  }

  return result;
}
