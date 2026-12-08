import { ConflictException } from '@nestjs/common';

import { assertAcyclicGraph } from '../../curriculum/utils/dependency-graph.util.js';

export interface ExperienceAccessibilityReference {
  readonly id: string;

  readonly alternativeExperienceId?: string;
}

export function assertValidAccessibilityReferences(
  experiences: readonly ExperienceAccessibilityReference[],
): void {
  const identifiers = new Set(experiences.map((experience) => experience.id));

  const edges: {
    from: string;
    to: string;
  }[] = [];

  for (const experience of experiences) {
    const alternative = experience.alternativeExperienceId;

    if (alternative === undefined) {
      continue;
    }

    if (!identifiers.has(alternative)) {
      throw new ConflictException(
        'Alternative experience must belong to the same curriculum version',
      );
    }

    if (alternative === experience.id) {
      throw new ConflictException('Experience cannot reference itself as an alternative');
    }

    edges.push({
      from: experience.id,
      to: alternative,
    });
  }

  assertAcyclicGraph([...identifiers], edges);
}
