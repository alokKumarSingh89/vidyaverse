import 'server-only';

import { isUuid } from '@/lib/auth/admin-user.validation';

import {
  CONCEPT_TYPES,
  DIFFICULTIES,
  OBJECTIVE_TYPES,
  UNIT_TYPES,
  type AuthoringKind,
} from '@/lib/auth/curriculum-authoring';

export class AuthoringValidationError extends Error {}

function text(
  data: FormData,
  name: string,
  maximum: number,
  optional = false,
): string | undefined {
  const value = data.get(name);

  if (optional && (value === null || value === '')) {
    return undefined;
  }

  if (typeof value !== 'string') {
    throw new AuthoringValidationError(
      `${name} is required.`,
    );
  }

  const normalized = value.normalize('NFC').trim();

  if (
    normalized.length === 0 ||
    normalized.length > maximum
  ) {
    throw new AuthoringValidationError(
      `${name} must contain between 1 and ${maximum} characters.`,
    );
  }

  return normalized;
}

function requiredText(
  data: FormData,
  name: string,
  maximum: number,
): string {
  const value = text(data, name, maximum);

  if (value === undefined) {
    throw new AuthoringValidationError(
      `${name} is required.`,
    );
  }

  return value;
}

export function requireUuid(
  value: unknown,
  name: string,
): string {
  if (typeof value !== 'string' || !isUuid(value)) {
    throw new AuthoringValidationError(
      `Invalid ${name}.`,
    );
  }

  return value;
}

function code(data: FormData): string {
  const value = requiredText(data, 'code', 80);

  if (!/^[A-Z0-9][A-Z0-9_-]*$/.test(value)) {
    throw new AuthoringValidationError(
      'Code must contain uppercase letters, numbers, underscores or hyphens.',
    );
  }

  return value;
}

function integer(
  data: FormData,
  name: string,
  minimum: number,
  maximum: number,
  optional = false,
): number | undefined {
  const value = data.get(name);

  if (optional && (value === null || value === '')) {
    return undefined;
  }

  if (
    typeof value !== 'string' ||
    !/^\d+$/.test(value)
  ) {
    throw new AuthoringValidationError(
      `${name} must be a whole number.`,
    );
  }

  const number = Number(value);

  if (
    !Number.isSafeInteger(number) ||
    number < minimum ||
    number > maximum
  ) {
    throw new AuthoringValidationError(
      `${name} must be between ${minimum} and ${maximum}.`,
    );
  }

  return number;
}

function choice<T extends string>(
  data: FormData,
  name: string,
  allowed: readonly T[],
): T {
  const value = data.get(name);

  const match = allowed.find(
    (option) => option === value,
  );

  if (match === undefined) {
    throw new AuthoringValidationError(
      `Invalid ${name}.`,
    );
  }

  return match;
}

export function parseAuthoringForm(
  kind: AuthoringKind,
  data: FormData,
): object {
  const description = text(
    data,
    'description',
    5000,
    true,
  );

  if (kind === 'curriculum') {
    return {
      programCourseId: requireUuid(
        data.get('programCourseId'),
        'program course',
      ),
      code: code(data),
      name: requiredText(data, 'name', 200),
      description,
    };
  }

  const title = requiredText(data, 'title', 200);

  if (kind === 'version') {
    const defaultLocale =
      text(data, 'defaultLocale', 35, true) ?? 'en';

    if (
      !/^[a-zA-Z]{2,8}(?:-[a-zA-Z0-9]{1,8})*$/.test(
        defaultLocale,
      )
    ) {
      throw new AuthoringValidationError(
        'Invalid locale.',
      );
    }

    return {
      title,
      description,
      defaultLocale,
      changeSummary: text(
        data,
        'changeSummary',
        5000,
        true,
      ),
    };
  }

  const content = {
    code: code(data),
    title,
    description,
    sortOrder: integer(
      data,
      'sortOrder',
      0,
      100000,
    ),
  };

  if (kind === 'unit') {
    const parent = data.get('parentUnitId');

    return {
      ...content,
      type: choice(data, 'type', UNIT_TYPES),
      parentUnitId:
        parent === null || parent === ''
          ? undefined
          : requireUuid(parent, 'parent unit'),
      estimatedMinutes: integer(
        data,
        'estimatedMinutes',
        1,
        10000,
        true,
      ),
    };
  }

  if (kind === 'concept') {
    return {
      ...content,
      curriculumUnitId: requireUuid(
        data.get('curriculumUnitId'),
        'curriculum unit',
      ),
      type: choice(data, 'type', CONCEPT_TYPES),
      difficulty: choice(
        data,
        'difficulty',
        DIFFICULTIES,
      ),
      estimatedMinutes: integer(
        data,
        'estimatedMinutes',
        1,
        10000,
        true,
      ),
    };
  }

  if (kind === 'objective') {
    return {
      ...content,
      type: choice(
        data,
        'type',
        OBJECTIVE_TYPES,
      ),
    };
  }

  throw new AuthoringValidationError(
    'Unsupported authoring operation.',
  );
}
