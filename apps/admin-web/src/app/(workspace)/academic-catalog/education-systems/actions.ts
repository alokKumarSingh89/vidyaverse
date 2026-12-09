'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import {
  canManageCatalog,
  parseEducationSystemForm,
  type CatalogFormState,
} from '@/lib/auth/academic-catalog';

import { requireAdminSession } from '@/lib/server/session';

import {
  deleteEducationSystem,
  isCatalogId,
  saveEducationSystem,
} from '@/lib/server/education-system-client';

import { ServiceError } from '@/lib/server/service-client';

const BASE = '/academic-catalog/education-systems';

function errorMessage(error: unknown, deleting = false): string {
  if (error instanceof ServiceError) {
    switch (error.status) {
      case 400:
        return 'Please check the submitted information.';

      case 401:
      case 403:
        return 'You are not authorized to perform this operation.';

      case 404:
        return 'This education system no longer exists.';

      case 409:
        return deleting
          ? 'This education system is referenced by other academic records and cannot be deleted.'
          : 'The code already exists or the record was modified. Please review your changes.';

      case 429:
        return 'Too many requests. Please try again shortly.';
    }
  }

  return 'The service is temporarily unavailable. Please try again.';
}

export async function submitEducationSystem(
  id: string | null,
  _state: CatalogFormState,
  data: FormData,
): Promise<CatalogFormState> {
  const session = await requireAdminSession();

  const operation = id === null ? 'create' : 'update';

  if (!canManageCatalog(session.principal.permissions, 'education-systems', operation)) {
    return { error: 'You do not have permission to perform this operation.' };
  }

  if (id !== null && !isCatalogId(id)) {
    return { error: 'Invalid education system identifier.' };
  }

  const input = parseEducationSystemForm(data);

  if (!input) {
    return { error: 'Please provide valid education system information.' };
  }

  try {
    await saveEducationSystem(session.token, input, id ?? undefined);
  } catch (error) {
    return {
      error: errorMessage(error),
      values: input,
    };
  }

  revalidatePath(BASE);

  if (id) {
    revalidatePath(`${BASE}/${id}`);
  }

  redirect(
    canManageCatalog(session.principal.permissions, 'education-systems', 'read')
      ? BASE
      : '/academic-catalog',
  );
}

export async function removeEducationSystem(
  id: string,
  _state: CatalogFormState,
  data: FormData,
): Promise<CatalogFormState> {
  const session = await requireAdminSession();

  if (!canManageCatalog(session.principal.permissions, 'education-systems', 'delete')) {
    return { error: 'You do not have permission to delete education systems.' };
  }

  if (!isCatalogId(id)) {
    return { error: 'Invalid education system identifier.' };
  }

  if (data.get('confirmed') !== 'yes') {
    return { error: 'Please confirm permanent deletion.' };
  }

  try {
    await deleteEducationSystem(session.token, id);
  } catch (error) {
    return { error: errorMessage(error, true) };
  }

  revalidatePath(BASE);
  redirect(
    canManageCatalog(session.principal.permissions, 'education-systems', 'read')
      ? BASE
      : '/academic-catalog',
  );
}
