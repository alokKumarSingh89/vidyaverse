import 'server-only';

import { notFound } from 'next/navigation';

import { hasPermission } from '@/lib/auth/permissions';

import { requireAdminSession } from './session';

import { ServiceError } from './service-client';

export async function requireCatalogAccess(
  permission: string,
) {
  const session = await requireAdminSession();

  if (
    !hasPermission(
      session.principal.permissions,
      permission,
    )
  ) {
    return null;
  }

  return session;
}

export async function catalogRequest<T>(
  request: () => Promise<T>,
): Promise<T | null> {
  try {
    return await request();
  } catch (error) {
    if (error instanceof ServiceError) {
      if (error.status === 403) {
        return null;
      }

      if (error.status === 404) {
        notFound();
      }
    }

    throw error;
  }
}
