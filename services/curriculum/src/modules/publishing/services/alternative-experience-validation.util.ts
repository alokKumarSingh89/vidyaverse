import { ConflictException } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { assertAcyclicGraph } from '../../curriculum/utils/dependency-graph.util.js';

interface ExperienceReference {
  readonly id: string;
  readonly configuration: Prisma.JsonValue;
}

export function validateAlternativeExperienceReferences(
  experiences: readonly ExperienceReference[],
): void {
  const experienceIds = new Set(experiences.map((experience) => experience.id));

  const edges: {
    from: string;
    to: string;
  }[] = [];

  for (const experience of experiences) {
    const configuration = experience.configuration;

    if (
      configuration === null ||
      typeof configuration !== 'object' ||
      Array.isArray(configuration)
    ) {
      throw new ConflictException('Invalid experience configuration');
    }

    const accessibility = configuration.accessibility;

    if (
      accessibility === null ||
      typeof accessibility !== 'object' ||
      Array.isArray(accessibility)
    ) {
      throw new ConflictException('Invalid experience accessibility');
    }

    const alternativeId = accessibility.alternativeExperienceId;

    if (alternativeId === undefined) {
      continue;
    }

    if (typeof alternativeId !== 'string' || !experienceIds.has(alternativeId)) {
      throw new ConflictException(
        'Alternative experience belongs to another curriculum version or does not exist',
      );
    }

    if (alternativeId === experience.id) {
      throw new ConflictException('Experience cannot reference itself');
    }

    edges.push({
      from: experience.id,
      to: alternativeId,
    });
  }

  assertAcyclicGraph([...experienceIds], edges);
}
