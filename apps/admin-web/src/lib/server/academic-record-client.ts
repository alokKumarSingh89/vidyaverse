import 'server-only';

import {
  getResourceConfig,
  isManagedResource,
  type FieldOption,
  type ManagedResource,
} from '@/lib/academic-catalog/resource-config';

import {
  isRecordId,
  isSafeWebsite,
  type CatalogRecordInput,
} from '@/lib/academic-catalog/record-validation';

import {
  canManageCatalog,
  isCatalogStatus,
  type CatalogPage,
  type CatalogStatus,
} from '@/lib/auth/academic-catalog';

import { readServiceJson, serviceRequest, ServiceError } from './service-client';

import { listEducationSystems } from './education-system-client';

export interface AcademicRecord {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly status: CatalogStatus;
  readonly values: CatalogRecordInput;
  readonly dependencyCounts: Record<string, number>;
  readonly relationLabels: Record<string, string>;
  readonly academicProgramId?: string;
  readonly academicAuthorityId?: string;
}

export type RelationOptions = Record<string, readonly FieldOption[]>;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function endpoint(resource: ManagedResource): string {
  const config = getResourceConfig(resource);

  const suffix = resource === 'program-courses' ? '/manage' : '';

  return `/api/v1/academic-catalog/${config.resource}${suffix}`;
}

export function parseAcademicRecord(resource: ManagedResource, value: unknown): AcademicRecord {
  if (
    !isObject(value) ||
    !isRecordId(value.id) ||
    typeof value.code !== 'string' ||
    typeof value.name !== 'string' ||
    !isCatalogStatus(value.status)
  ) {
    throw new ServiceError(503);
  }

  const config = getResourceConfig(resource);
  const values: CatalogRecordInput = {};
  const dependencyCounts: Record<string, number> = {};
  const relationLabels: Record<string, string> = {};

  for (const field of config.fields) {
    const item = value[field.name];

    if (item === null && !field.required) {
      values[field.name] = null;
      continue;
    }

    if (field.kind === 'number') {
      if (
        typeof item !== 'number' ||
        !Number.isFinite(item) ||
        item < 0 ||
        (field.decimalPlaces === undefined
          ? !Number.isSafeInteger(item)
          : Math.abs(
              item * 10 ** field.decimalPlaces - Math.round(item * 10 ** field.decimalPlaces),
            ) > 1e-8) ||
        (field.min !== undefined && item < field.min) ||
        (field.max !== undefined && item > field.max)
      ) {
        throw new ServiceError(503);
      }

      values[field.name] = item;
      continue;
    }

    if (
      typeof item !== 'string' ||
      (field.required && !item.trim()) ||
      (field.maxLength !== undefined && item.length > field.maxLength)
    ) {
      throw new ServiceError(503);
    }

    if (field.kind === 'select' && !field.options?.some((option) => option.value === item)) {
      throw new ServiceError(503);
    }

    if (field.kind === 'relation' && !isRecordId(item)) {
      throw new ServiceError(503);
    }

    if (field.kind === 'url' && !isSafeWebsite(item)) {
      throw new ServiceError(503);
    }

    values[field.name] = item;
  }

  for (const dependency of config.dependencies) {
    const count = value[dependency.field];

    if (!isCount(count)) {
      throw new ServiceError(503);
    }

    dependencyCounts[dependency.field] = count;
  }

  for (const field of config.fields) {
    if (field.kind !== 'relation') continue;

    if (!field.required && values[field.name] === null) {
      continue;
    }

    const relationKey = field.name.replace(/Id$/, '');
    const relation = value[relationKey];

    if (
      !isObject(relation) ||
      relation.id !== values[field.name] ||
      typeof relation.name !== 'string' ||
      typeof relation.code !== 'string'
    ) {
      throw new ServiceError(503);
    }

    relationLabels[field.name] = `${relation.name} (${relation.code})`;
  }

  return {
    id: value.id,
    code: value.code,
    name: value.name,
    status: value.status,
    values,
    dependencyCounts,
    ...(isRecordId(value.academicProgramId) ? { academicProgramId: value.academicProgramId } : {}),
    ...(isRecordId(value.academicAuthorityId)
      ? { academicAuthorityId: value.academicAuthorityId }
      : {}),
    relationLabels,
  };
}

export async function listAcademicRecords(
  token: string,
  resource: ManagedResource,
  options: {
    page?: number;
    search?: string;
    status?: CatalogStatus;
  } = {},
): Promise<CatalogPage<AcademicRecord>> {
  const query = new URLSearchParams({
    page: String(options.page ?? 1),
    limit: '20',
  });

  if (options.search) query.set('search', options.search);
  if (options.status) query.set('status', options.status);

  const response = await serviceRequest('curriculum', `${endpoint(resource)}?${query}`, { token });

  const result = await readServiceJson(response);

  if (!isObject(result) || !Array.isArray(result.items) || !isObject(result.pagination)) {
    throw new ServiceError(503);
  }

  const p = result.pagination;

  if (
    !isCount(p.page) ||
    p.page < 1 ||
    !isCount(p.limit) ||
    p.limit < 1 ||
    p.limit > 100 ||
    !isCount(p.total) ||
    !isCount(p.totalPages) ||
    typeof p.hasNext !== 'boolean' ||
    typeof p.hasPrevious !== 'boolean' ||
    result.items.length > p.limit
  ) {
    throw new ServiceError(503);
  }

  return {
    items: result.items.map((item) => parseAcademicRecord(resource, item)),
    pagination: {
      page: p.page,
      limit: p.limit,
      total: p.total,
      totalPages: p.totalPages,
      hasNext: p.hasNext,
      hasPrevious: p.hasPrevious,
    },
  };
}

export async function getAcademicRecord(
  token: string,
  resource: ManagedResource,
  id: string,
): Promise<AcademicRecord> {
  if (!isRecordId(id)) {
    throw new ServiceError(400);
  }

  const response = await serviceRequest('curriculum', `${endpoint(resource)}/${id}`, { token });

  const record = parseAcademicRecord(resource, await readServiceJson(response));

  if (record.id !== id) {
    throw new ServiceError(503);
  }

  return record;
}

export async function saveAcademicRecord(
  token: string,
  resource: ManagedResource,
  input: CatalogRecordInput,
  id?: string,
): Promise<AcademicRecord> {
  if (id !== undefined && !isRecordId(id)) {
    throw new ServiceError(400);
  }

  const response = await serviceRequest(
    'curriculum',
    id ? `${endpoint(resource)}/${id}` : endpoint(resource),
    {
      method: id ? 'PUT' : 'POST',
      token,
      body: input,
    },
  );

  const record = parseAcademicRecord(resource, await readServiceJson(response));

  if (id && record.id !== id) {
    throw new ServiceError(503);
  }

  return record;
}

export async function deleteAcademicRecord(
  token: string,
  resource: ManagedResource,
  id: string,
): Promise<void> {
  if (!isRecordId(id)) {
    throw new ServiceError(400);
  }

  const response = await serviceRequest('curriculum', `${endpoint(resource)}/${id}`, {
    method: 'DELETE',
    token,
  });

  if (response.status !== 204) {
    await response.body?.cancel().catch(() => undefined);

    throw new ServiceError(response.ok ? 503 : response.status);
  }
}

export async function loadRelationOptions(
  token: string,
  permissions: readonly string[],
  resource: ManagedResource,
  initial?: AcademicRecord,
): Promise<RelationOptions> {
  const config = getResourceConfig(resource);
  const result: RelationOptions = {};

  for (const field of config.fields) {
    if (field.kind !== 'relation') continue;

    if (initial && field.immutable) {
      const id = initial.values[field.name];

      if (id === null && !field.required) {
        result[field.name] = [];
        continue;
      }

      if (typeof id !== 'string') {
        throw new ServiceError(503);
      }

      result[field.name] = [
        {
          value: id,
          label: initial.relationLabels[field.name] ?? id,
        },
      ];

      continue;
    }

    const relation = field.relation;

    if (!relation || !canManageCatalog(permissions, relation, 'read')) {
      throw new ServiceError(403);
    }

    const options: FieldOption[] = [];

    for (let page = 1; page <= 100; page += 1) {
      const query = {
        page,
        status: 'ACTIVE' as const,
      };

      const records =
        relation === 'education-systems'
          ? await listEducationSystems(token, query)
          : isManagedResource(relation)
            ? await listAcademicRecords(token, relation, query)
            : null;

      if (!records) {
        throw new ServiceError(503);
      }

      for (const record of records.items) {
        options.push({
          value: record.id,
          label: `${record.name} (${record.code})`,
          ...('academicProgramId' in record && typeof record.academicProgramId === 'string'
            ? { academicProgramId: record.academicProgramId }
            : {}),
          ...('academicAuthorityId' in record && typeof record.academicAuthorityId === 'string'
            ? { academicAuthorityId: record.academicAuthorityId }
            : {}),
        });
      }

      if (!records.pagination.hasNext) {
        result[field.name] = options;
        break;
      }

      if (page === 100) {
        throw new ServiceError(503);
      }
    }
  }

  return result;
}
