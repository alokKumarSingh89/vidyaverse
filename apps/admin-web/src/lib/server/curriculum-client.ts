import 'server-only';

import type {
  ExplorerPage,
  VersionSummary,
  VersionDetails,
  UnitSummary,
  ConceptSummary,
  ConceptDetails,
} from '@/lib/auth/curriculum.types';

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

function explorerRecord(value: unknown): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new ServiceError(503);
  }

  return value;
}

function explorerText(value: unknown): string {
  if (typeof value !== 'string') {
    throw new ServiceError(503);
  }

  return value;
}

function explorerCount(value: unknown): number {
  if (!nonNegativeInteger(value)) {
    throw new ServiceError(503);
  }

  return value;
}

function explorerNullableText(value: unknown): string | null {
  return value === null ? null : explorerText(value);
}

function parseVersion(value: unknown): VersionSummary {
  const item = explorerRecord(value);

  return {
    id: explorerText(item.id),
    curriculumId: explorerText(item.curriculumId),
    version: explorerCount(item.version),
    title: explorerText(item.title),
    status: explorerText(item.status),
    defaultLocale: explorerText(item.defaultLocale),
  };
}

function parseUnit(value: unknown): UnitSummary {
  const item = explorerRecord(value);
  const counts = explorerRecord(item._count);

  return {
    id: explorerText(item.id),
    curriculumVersionId: explorerText(item.curriculumVersionId),
    parentUnitId: explorerNullableText(item.parentUnitId),
    code: explorerText(item.code),
    title: explorerText(item.title),
    type: explorerText(item.type),
    childCount: explorerCount(counts.childUnits),
    conceptCount: explorerCount(counts.concepts),
  };
}

function parseConcept(value: unknown): ConceptSummary {
  const item = explorerRecord(value);
  const counts = explorerRecord(item._count);

  return {
    id: explorerText(item.id),
    curriculumVersionId: explorerText(item.curriculumVersionId),
    curriculumUnitId: explorerText(item.curriculumUnitId),
    code: explorerText(item.code),
    title: explorerText(item.title),
    type: explorerText(item.type),
    difficulty: explorerText(item.difficulty),
    objectiveCount: explorerCount(counts.objectives),
    experienceCount: explorerCount(counts.experiences),
    prerequisiteCount: explorerCount(counts.prerequisites),
  };
}

async function getExplorerResource(token: string, path: string): Promise<unknown> {
  const response = await serviceRequest('curriculum', `/api/v1/${path}`, { token });

  return readServiceJson(response);
}

async function getExplorerPage<T>(
  token: string,
  path: string,
  page: number,
  parse: (value: unknown) => T,
  unitId?: string,
): Promise<ExplorerPage<T>> {
  const query = new URLSearchParams({
    page: String(page),
    limit: '20',
  });

  if (unitId) {
    query.set('unitId', unitId);
  }

  const value = explorerRecord(await getExplorerResource(token, `${path}?${query.toString()}`));

  const pagination = explorerRecord(value.pagination);

  if (
    !Array.isArray(value.items) ||
    typeof pagination.hasNext !== 'boolean' ||
    typeof pagination.hasPrevious !== 'boolean'
  ) {
    throw new ServiceError(503);
  }

  return {
    items: value.items.map(parse),
    pagination: {
      page: explorerCount(pagination.page),
      limit: explorerCount(pagination.limit),
      total: explorerCount(pagination.total),
      totalPages: explorerCount(pagination.totalPages),
      hasNext: pagination.hasNext,
      hasPrevious: pagination.hasPrevious,
    },
  };
}

export function listVersions(
  token: string,
  curriculumId: string,
  page = 1,
): Promise<ExplorerPage<VersionSummary>> {
  return getExplorerPage(
    token,
    `curricula/${encodeURIComponent(curriculumId)}/versions`,
    page,
    parseVersion,
  );
}

export async function getVersion(token: string, versionId: string): Promise<VersionDetails> {
  const item = explorerRecord(
    await getExplorerResource(token, `curriculum-versions/${encodeURIComponent(versionId)}`),
  );

  return {
    ...parseVersion(item),
    description: explorerNullableText(item.description),
    curriculum: parseCurriculum(item.curriculum),
    unitCount: explorerCount(explorerRecord(item._count).units),
  };
}

export function listUnits(
  token: string,
  versionId: string,
  page = 1,
): Promise<ExplorerPage<UnitSummary>> {
  return getExplorerPage(
    token,
    `curriculum-versions/${encodeURIComponent(versionId)}/units`,
    page,
    parseUnit,
  );
}

export function listConcepts(
  token: string,
  versionId: string,
  page = 1,
  unitId?: string,
): Promise<ExplorerPage<ConceptSummary>> {
  return getExplorerPage(
    token,
    `curriculum-versions/${encodeURIComponent(versionId)}/concepts`,
    page,
    parseConcept,
    unitId,
  );
}

export async function getConcept(
  token: string,
  versionId: string,
  conceptId: string,
): Promise<ConceptDetails> {
  const item = explorerRecord(
    await getExplorerResource(
      token,
      `curriculum-versions/${encodeURIComponent(versionId)}/concepts/${encodeURIComponent(conceptId)}`,
    ),
  );

  return {
    ...parseConcept(item),
    description: explorerNullableText(item.description),
    unitTitle: explorerText(explorerRecord(item.curriculumUnit).title),
    translationCount: explorerCount(explorerRecord(item._count).translations),
  };
}
