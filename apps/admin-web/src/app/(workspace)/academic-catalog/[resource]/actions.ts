'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { canManageCatalog, type CatalogFormState } from '@/lib/auth/academic-catalog';

import {
  getResourceConfig,
  isManagedResource,
  resourceHref,
} from '@/lib/academic-catalog/resource-config';

import { isRecordId, parseCatalogRecord } from '@/lib/academic-catalog/record-validation';

import { deleteAcademicRecord, saveAcademicRecord } from '@/lib/server/academic-record-client';

import { requireAdminSession } from '@/lib/server/session';

import { ServiceError } from '@/lib/server/service-client';

function message(error: unknown, deleting = false): string {
  if (error instanceof ServiceError) {
    switch (error.status) {
      case 400:
        return 'Please check the submitted information.';

      case 401:
      case 403:
        return 'You are not authorized to perform this operation.';

      case 404:
        return 'The record or its parent no longer exists.';

      case 409:
        return deleting
          ? 'The record is referenced by other academic records and cannot be deleted.'
          : 'The code, parent relationship or status conflicts with existing academic records.';

      case 429:
        return 'Too many requests. Please try again shortly.';
    }
  }

  return 'The service is temporarily unavailable. Please try again.';
}

export async function submitAcademicRecord(
  resource: string,
  id: string | null,
  _state: CatalogFormState,
  form: FormData,
): Promise<CatalogFormState> {
  const session = await requireAdminSession();

  if (!isManagedResource(resource)) {
    return { error: 'Unsupported academic resource.' };
  }

  const operation = id === null ? 'create' : 'update';
  const permissions = session.principal.permissions;

  if (!canManageCatalog(permissions, resource, operation)) {
    return { error: 'You do not have permission for this operation.' };
  }

  if (id !== null && !isRecordId(id)) {
    return { error: 'Invalid record identifier.' };
  }

  const config = getResourceConfig(resource);

  for (const field of config.fields) {
    if (
      field.kind === 'relation' &&
      field.relation &&
      (id === null || !field.immutable) &&
      !canManageCatalog(permissions, field.relation, 'read')
    ) {
      return {
        error: `Read permission for ${field.label.toLowerCase()} is required.`,
      };
    }
  }

  const parsed = parseCatalogRecord(resource, form);

  if (!parsed.success) {
    return { error: parsed.error };
  }

  try {
    await saveAcademicRecord(session.token, resource, parsed.data, id ?? undefined);
  } catch (error) {
    return { error: message(error) };
  }

  const base = resourceHref(resource);

  revalidatePath(base);
  revalidatePath('/academic-catalog');

  if (id) {
    revalidatePath(`${base}/${id}`);
  }

  redirect(canManageCatalog(permissions, resource, 'read') ? base : '/academic-catalog');
}

export async function removeAcademicRecord(
  resource: string,
  id: string,
  _state: CatalogFormState,
  form: FormData,
): Promise<CatalogFormState> {
  const session = await requireAdminSession();

  if (!isManagedResource(resource)) {
    return { error: 'Unsupported academic resource.' };
  }

  const permissions = session.principal.permissions;

  if (!canManageCatalog(permissions, resource, 'delete')) {
    return { error: 'You do not have permission to delete this record.' };
  }

  if (!isRecordId(id)) {
    return { error: 'Invalid record identifier.' };
  }

  if (form.get('confirmed') !== 'yes') {
    return { error: 'Please confirm permanent deletion.' };
  }

  try {
    await deleteAcademicRecord(session.token, resource, id);
  } catch (error) {
    return { error: message(error, true) };
  }

  const base = resourceHref(resource);

  revalidatePath(base);
  revalidatePath('/academic-catalog');

  redirect(canManageCatalog(permissions, resource, 'read') ? base : '/academic-catalog');
}
