import { ConflictException } from '@nestjs/common';

import { UserStatus } from '../../../generated/prisma/enums.js';

import { assertReactivationEligibility } from './account-reactivation-policy.util.js';

export interface RestorationEligibility {
  readonly email: string | null;
  readonly emailVerifiedAt: Date | null;
  readonly hasCredential: boolean;
}

export function resolveRestorationStatus(
  previousStatus: UserStatus | null,
  eligibility: RestorationEligibility,
): UserStatus {
  switch (previousStatus) {
    case UserStatus.ACTIVE:
      if (!eligibility.email) {
        throw new ConflictException(
          'Account does not satisfy restoration requirements',
        );
      }

      assertReactivationEligibility(eligibility);

      return UserStatus.ACTIVE;

    case UserStatus.SUSPENDED:
      return UserStatus.SUSPENDED;

    case UserStatus.PENDING_VERIFICATION:
      if (!eligibility.email || eligibility.emailVerifiedAt !== null) {
        throw new ConflictException(
          'Account does not satisfy verification requirements',
        );
      }

      return UserStatus.PENDING_VERIFICATION;

    case UserStatus.DEACTIVATED:
    case null:
      return UserStatus.DEACTIVATED;

    default:
      throw new ConflictException('Unsupported previous account status');
  }
}
