import { ConflictException } from '@nestjs/common';

import { UserStatus } from '../../../generated/prisma/enums.js';

export interface ReactivationEligibility {
  readonly emailVerifiedAt: Date | null;
  readonly hasCredential: boolean;
}

export function resolveReactivationTransition(status: UserStatus): boolean {
  if (status === UserStatus.ACTIVE) {
    return false;
  }

  if (status === UserStatus.SUSPENDED) {
    return true;
  }

  throw new ConflictException(
    'Account cannot be reactivated from its current status',
  );
}

export function assertReactivationEligibility(
  eligibility: ReactivationEligibility,
): void {
  if (
    !(eligibility.emailVerifiedAt instanceof Date) ||
    !Number.isFinite(eligibility.emailVerifiedAt.getTime()) ||
    !eligibility.hasCredential
  ) {
    throw new ConflictException(
      'Account does not satisfy reactivation requirements',
    );
  }
}
