import { ConflictException } from '@nestjs/common';

import { CurriculumStatus } from '../../../generated/prisma/enums.js';

export function assertCurriculumCloneable(status: CurriculumStatus): void {
  if (status !== CurriculumStatus.PUBLISHED && status !== CurriculumStatus.ARCHIVED) {
    throw new ConflictException('Only published or archived curriculum versions can be cloned');
  }
}

export function calculateNextVersion(currentMaximum: number): number {
  if (!Number.isSafeInteger(currentMaximum) || currentMaximum < 1 || currentMaximum >= 2147483647) {
    throw new ConflictException('Curriculum version limit exceeded');
  }

  return currentMaximum + 1;
}
