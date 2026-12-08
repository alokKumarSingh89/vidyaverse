import { ConflictException } from '@nestjs/common';

import { CurriculumStatus } from '../../../generated/prisma/enums.js';

const ALLOWED_TRANSITIONS: Readonly<Record<CurriculumStatus, readonly CurriculumStatus[]>> = {
  DRAFT: [CurriculumStatus.IN_REVIEW, CurriculumStatus.ARCHIVED],

  IN_REVIEW: [CurriculumStatus.CHANGES_REQUESTED, CurriculumStatus.APPROVED],

  CHANGES_REQUESTED: [CurriculumStatus.DRAFT, CurriculumStatus.ARCHIVED],

  APPROVED: [CurriculumStatus.PUBLISHED, CurriculumStatus.CHANGES_REQUESTED],

  PUBLISHED: [CurriculumStatus.ARCHIVED],

  ARCHIVED: [],
};

export function assertCurriculumTransition(
  current: CurriculumStatus,
  next: CurriculumStatus,
): void {
  if (!ALLOWED_TRANSITIONS[current]?.includes(next)) {
    throw new ConflictException('Invalid curriculum lifecycle transition');
  }
}

export function assertCurriculumEditable(status: CurriculumStatus): void {
  if (status !== CurriculumStatus.DRAFT) {
    throw new ConflictException('Only draft curriculum versions can be edited');
  }
}
