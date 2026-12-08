import 'server-only';

import type { CurriculumPage, CurriculumSummary } from '@/lib/auth/curriculum.types';

import { isRecord } from '@/lib/auth/validation';

import { readServiceJson, serviceRequest, ServiceError } from './service-client';

function parseCurriculum(value: unknown): CurriculumSummary {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.code !== 'string' ||
    typeof value.name !== 'string' ||
    typeof value.status !== 'string'
  ) {
    throw new ServiceError(503);
  }

  return {
    id: value.id,
    code: value.code,
    name: value.name,
    status: value.status,
  };
}

function nonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

export async function listCurricula(
  token: string,
  options: {
    page?: number;
    limit?: number;
    search?: string;
  } = {},
): Promise<CurriculumPage> {
  const query = new URLSearchParams({
    page: String(options.page ?? 1),
    limit: String(options.limit ?? 20),
  });

  if (options.search) {
    query.set('search', options.search);
  }

  const response = await serviceRequest('curriculum', `/api/v1/curricula?${query.toString()}`, {
    token,
  });

  const value = await readServiceJson(response);

  if (!isRecord(value) || !Array.isArray(value.items) || !isRecord(value.pagination)) {
    throw new ServiceError(503);
  }

  const pagination = value.pagination;

  if (
    !nonNegativeInteger(pagination.page) ||
    !nonNegativeInteger(pagination.limit) ||
    !nonNegativeInteger(pagination.total) ||
    !nonNegativeInteger(pagination.totalPages) ||
    typeof pagination.hasNext !== 'boolean' ||
    typeof pagination.hasPrevious !== 'boolean'
  ) {
    throw new ServiceError(503);
  }

  return {
    items: value.items.map(parseCurriculum),
    pagination: {
      page: pagination.page,
      limit: pagination.limit,
      total: pagination.total,
      totalPages: pagination.totalPages,
      hasNext: pagination.hasNext,
      hasPrevious: pagination.hasPrevious,
    },
  };
}
