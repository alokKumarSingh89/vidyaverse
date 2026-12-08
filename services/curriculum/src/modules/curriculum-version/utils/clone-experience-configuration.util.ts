import { ConflictException } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { requireMappedId } from './clone-mapping.util.js';

export function cloneExperienceConfiguration(
  configuration: Prisma.JsonValue,
  objectiveMapping: ReadonlyMap<string, string>,
  experienceMapping: ReadonlyMap<string, string>,
): Prisma.InputJsonObject {
  if (configuration === null || typeof configuration !== 'object' || Array.isArray(configuration)) {
    throw new ConflictException('Invalid experience configuration');
  }

  const cloned = structuredClone(configuration);

  const objectiveIds = cloned.learningObjectiveIds;

  if (!Array.isArray(objectiveIds) || objectiveIds.some((id) => typeof id !== 'string')) {
    throw new ConflictException('Invalid experience objective references');
  }

  cloned.learningObjectiveIds = objectiveIds.map((id) => {
    if (typeof id !== 'string') {
      throw new ConflictException('Invalid objective identifier');
    }

    return requireMappedId(objectiveMapping, id);
  });

  const accessibility = cloned.accessibility;

  if (accessibility !== undefined) {
    if (
      accessibility === null ||
      typeof accessibility !== 'object' ||
      Array.isArray(accessibility)
    ) {
      throw new ConflictException('Invalid accessibility configuration');
    }

    const alternativeId = accessibility.alternativeExperienceId;

    if (alternativeId !== undefined) {
      if (typeof alternativeId !== 'string') {
        throw new ConflictException('Invalid alternative experience reference');
      }

      accessibility.alternativeExperienceId = requireMappedId(experienceMapping, alternativeId);
    }
  }

  return cloned as Prisma.InputJsonObject;
}
