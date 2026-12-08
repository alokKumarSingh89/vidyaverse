import { BadRequestException } from '@nestjs/common';

import type { CloneCurriculumVersionInput } from '../types/curriculum-cloning.types.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalizeIdentifier(value: string): string {
  if (typeof value !== 'string' || !UUID_PATTERN.test(value)) {
    throw new BadRequestException('Invalid curriculum clone identifier');
  }

  return value.toLowerCase();
}

function normalizeOptionalText(
  value: string | undefined,
  maximumLength: number,
): string | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== 'string') {
    throw new BadRequestException('Invalid curriculum clone text');
  }

  const normalized = value.trim().normalize('NFC');

  if (
    normalized.length === 0 ||
    Array.from(normalized).length > maximumLength ||
    /\p{Cc}/u.test(normalized)
  ) {
    throw new BadRequestException('Invalid curriculum clone text');
  }

  return normalized;
}

export function normalizeCloneInput(
  input: CloneCurriculumVersionInput,
): CloneCurriculumVersionInput {
  return {
    sourceVersionId: normalizeIdentifier(input.sourceVersionId),

    actorUserId: normalizeIdentifier(input.actorUserId),

    title: normalizeOptionalText(input.title, 200),

    changeSummary: normalizeOptionalText(input.changeSummary, 5000),
  };
}
