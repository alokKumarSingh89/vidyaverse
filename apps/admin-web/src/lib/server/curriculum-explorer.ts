import 'server-only';

import { notFound } from 'next/navigation';

import { isUuid } from '@/lib/auth/admin-user.validation';

import { ADMIN_PERMISSION, hasPermission } from '@/lib/auth/permissions';

import { requireAdminSession } from './session';
import { ServiceError } from './service-client';
import { getVersion } from './curriculum-client';

export async function explorerSession(...ids: string[]) {
  const session = await requireAdminSession();

  if (!hasPermission(session.principal.permissions, ADMIN_PERMISSION.CURRICULUM_READ)) {
    return null;
  }

  if (!ids.every(isUuid)) {
    notFound();
  }

  return session;
}

export async function explorerRequest<T>(request: Promise<T>): Promise<T | null> {
  try {
    return await request;
  } catch (error) {
    if (error instanceof ServiceError) {
      console.info('[CurriculumExplorer] Service error', {
        status: error.status,
      });
      if (error.status === 404) {
        notFound();
      }

      if (error.status === 403) {
        return null;
      }
    }

    throw error;
  }
}

export async function ownedVersion(token: string, curriculumId: string, versionId: string) {
  const version = await explorerRequest(getVersion(token, versionId));

  if (
    version &&
    (version.id !== versionId ||
      version.curriculumId !== curriculumId ||
      version.curriculum.id !== curriculumId)
  ) {
    notFound();
  }

  return version;
}

export function explorerPage(value: string | string[] | undefined): number {
  const page = typeof value === 'string' ? Number(value) : 1;

  return Number.isSafeInteger(page) && page >= 1 && page <= 1000 ? page : 1;
}
