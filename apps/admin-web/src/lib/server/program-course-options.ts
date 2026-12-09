import 'server-only';

import { isRecordId } from '@/lib/academic-catalog/record-validation';

import { readServiceJson, serviceRequest, ServiceError } from './service-client';

interface AcademicReference {
  readonly id: string;
  readonly code: string;
  readonly name: string;
}

export interface ProgramCourseOption {
  readonly value: string;
  readonly label: string;
  readonly program: AcademicReference;
  readonly level: AcademicReference;
  readonly term: AcademicReference;
  readonly subject: AcademicReference;
  readonly authority: AcademicReference;
  readonly specialization: AcademicReference | null;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function reference(value: unknown): AcademicReference {
  if (
    !isObject(value) ||
    !isRecordId(value.id) ||
    typeof value.code !== 'string' ||
    typeof value.name !== 'string'
  ) {
    throw new ServiceError(503);
  }

  return {
    id: value.id,
    code: value.code,
    name: value.name,
  };
}

export function parseProgramCourseOption(value: unknown): ProgramCourseOption {
  if (!isObject(value) || !isRecordId(value.id) || typeof value.code !== 'string') {
    throw new ServiceError(503);
  }

  const program = reference(value.program);
  const level = reference(value.level);
  const term = reference(value.term);
  const subject = reference(value.subject);
  const authority = reference(value.authority);

  const specialization = value.specialization === null ? null : reference(value.specialization);

  return {
    value: value.id,
    label: `${subject.name} (${value.code})`,
    program,
    level,
    term,
    subject,
    authority,
    specialization,
  };
}

export async function loadProgramCourseOptions(
  token: string,
): Promise<readonly ProgramCourseOption[]> {
  const options: ProgramCourseOption[] = [];

  for (let page = 1; page <= 100; page += 1) {
    const query = new URLSearchParams({
      page: String(page),
      limit: '100',
    });

    const response = await serviceRequest(
      'curriculum',
      `/api/v1/academic-catalog/program-courses?${query}`,
      { token },
    );

    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      throw new ServiceError(response.status);
    }

    const body: unknown = await readServiceJson(response);

    if (
      !isObject(body) ||
      !Array.isArray(body.items) ||
      !isObject(body.pagination) ||
      typeof body.pagination.hasMore !== 'boolean'
    ) {
      throw new ServiceError(503);
    }

    options.push(...body.items.map(parseProgramCourseOption));

    if (!body.pagination.hasMore) {
      return options;
    }
  }

  throw new ServiceError(503);
}
