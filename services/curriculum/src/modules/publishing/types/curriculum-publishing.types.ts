import type { CurriculumStatus } from '../../../generated/prisma/enums.js';

export interface CurriculumTransitionInput {
  readonly versionId: string;
  readonly actorUserId: string;
}

export interface CurriculumTransitionResult {
  readonly versionId: string;
  readonly previousStatus: CurriculumStatus;
  readonly status: CurriculumStatus;
  readonly archivedVersionCount: number;
  readonly publishedAt: Date | null;
}
