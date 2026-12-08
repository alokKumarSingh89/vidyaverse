import { ConflictException } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { requireMappedId } from './clone-mapping.util.js';

export function cloneExperienceConfiguration(
  configuration: Prisma.JsonValue,
  objectiveMapping: ReadonlyMap<string, string>,
): Prisma.InputJsonObject {
  if (configuration === null || typeof configuration !== 'object' || Array.isArray(configuration)) {
    throw new ConflictException('Invalid experience configuration');
  }

  const cloned = structuredClone(configuration);

  const objectiveIds = cloned.learningObjectiveIds;

  if (!Array.isArray(objectiveIds) || objectiveIds.some((id) => typeof id !== 'string')) {
    throw new ConflictException('Invalid experience objective references');
  }

  const mappedIds = objectiveIds.map((id) => {
    if (typeof id !== 'string') {
      throw new ConflictException('Invalid objective identifier');
    }

    return requireMappedId(objectiveMapping, id);
  });

  return {
    ...cloned,
    learningObjectiveIds: mappedIds,
  } as Prisma.InputJsonObject;
}
