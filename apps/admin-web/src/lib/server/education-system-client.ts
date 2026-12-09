import 'server-only';

import {
  isCatalogStatus,
  type CatalogPage,
  type CatalogStatus,
  type EducationSystem,
  type EducationSystemInput,
} from '@/lib/auth/academic-catalog';

import { readServiceJson, ServiceError, serviceRequest } from './service-client';

const ENDPOINT = '/api/v1/academic-catalog/education-systems';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isCatalogId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function isDate(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value));
}

function parseSystem(value: unknown): EducationSystem {
  if (
    !isRecord(value) ||
    !isCatalogId(value.id) ||
    typeof value.code !== 'string' ||
    typeof value.name !== 'string' ||
    !isNullableString(value.countryCode) ||
    !isNullableString(value.description) ||
    !isCatalogStatus(value.status) ||
    !isCount(value.authorityCount) ||
    !isDate(value.createdAt) ||
    !isDate(value.updatedAt)
  ) {
    throw new ServiceError(503);
  }

  return {
    id: value.id,
    code: value.code,
    name: value.name,
    countryCode: value.countryCode,
    description: value.description,
    status: value.status,
    authorityCount: value.authorityCount,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  };
}

export async function listEducationSystems(
  token: string,
  options: {
    page?: number;
    search?: string;
    status?: CatalogStatus;
  } = {},
): Promise<CatalogPage<EducationSystem>> {
  const query = new URLSearchParams({
    page: String(options.page ?? 1),
    limit: '20',
  });

  if (options.search) query.set('search', options.search);
  if (options.status) query.set('status', options.status);

  const response = await serviceRequest('curriculum', `${ENDPOINT}?${query}`, { token });

  const value = await readServiceJson(response);

  if (!isRecord(value) || !Array.isArray(value.items) || !isRecord(value.pagination)) {
    throw new ServiceError(503);
  }

  const p = value.pagination;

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
    value.items.length > p.limit
  ) {
    throw new ServiceError(503);
  }

  return {
    items: value.items.map(parseSystem),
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

export async function getEducationSystem(token: string, id: string): Promise<EducationSystem> {
  if (!isCatalogId(id)) {
    throw new ServiceError(400);
  }

  const response = await serviceRequest('curriculum', `${ENDPOINT}/${id}`, { token });

  const record = parseSystem(await readServiceJson(response));

  if (record.id !== id) {
    throw new ServiceError(503);
  }

  return record;
}

export async function saveEducationSystem(
  token: string,
  input: EducationSystemInput,
  id?: string,
): Promise<EducationSystem> {
  if (id !== undefined && !isCatalogId(id)) {
    throw new ServiceError(400);
  }

  const response = await serviceRequest('curriculum', id ? `${ENDPOINT}/${id}` : ENDPOINT, {
    method: id ? 'PUT' : 'POST',
    token,
    body: input,
  });

  const record = parseSystem(await readServiceJson(response));

  if (id && record.id !== id) {
    throw new ServiceError(503);
  }

  return record;
}

export async function deleteEducationSystem(token: string, id: string): Promise<void> {
  if (!isCatalogId(id)) {
    throw new ServiceError(400);
  }

  const response = await serviceRequest('curriculum', `${ENDPOINT}/${id}`, {
    method: 'DELETE',
    token,
  });

  if (response.status !== 204) {
    await response.body?.cancel().catch(() => undefined);

    throw new ServiceError(response.ok ? 503 : response.status);
  }
}
