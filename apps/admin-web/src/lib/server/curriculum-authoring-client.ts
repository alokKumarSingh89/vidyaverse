import 'server-only';

import { isRecord } from '@/lib/auth/validation';

import { isUuid } from '@/lib/auth/admin-user.validation';

import {
  readServiceJson,
  serviceRequest,
  ServiceError,
} from './service-client';

export interface CreatedResource {
  readonly id: string;
}

async function createResource(
  token: string,
  path: string,
  body: object,
): Promise<CreatedResource> {
  const response = await serviceRequest(
    'curriculum',
    path,
    {
      method: 'POST',
      token,
      body,
    },
  );

  const result = await readServiceJson(response);

  if (
    !isRecord(result) ||
    typeof result.id !== 'string' ||
    !isUuid(result.id)
  ) {
    throw new ServiceError(503);
  }

  return {
    id: result.id,
  };
}

export function createCurriculum(
  token: string,
  body: object,
) {
  return createResource(
    token,
    '/api/v1/curricula',
    body,
  );
}

export function createCurriculumVersion(
  token: string,
  curriculumId: string,
  body: object,
) {
  return createResource(
    token,
    `/api/v1/curricula/${encodeURIComponent(curriculumId)}/versions`,
    body,
  );
}

export function createCurriculumUnit(
  token: string,
  versionId: string,
  body: object,
) {
  return createResource(
    token,
    `/api/v1/curriculum-versions/${encodeURIComponent(versionId)}/units`,
    body,
  );
}

export function createLearningConcept(
  token: string,
  versionId: string,
  body: object,
) {
  return createResource(
    token,
    `/api/v1/curriculum-versions/${encodeURIComponent(versionId)}/concepts`,
    body,
  );
}

export function createLearningObjective(
  token: string,
  versionId: string,
  conceptId: string,
  body: object,
) {
  return createResource(
    token,
    `/api/v1/curriculum-versions/${encodeURIComponent(versionId)}/concepts/${encodeURIComponent(conceptId)}/objectives`,
    body,
  );
}
