import { ConflictException } from '@nestjs/common';

import { GuardianConsentAction } from '../../../generated/prisma/enums.js';

export const CONSENT_TRANSITION = {
  APPEND: 'APPEND',
  UNCHANGED: 'UNCHANGED',
} as const;

export type ConsentTransition =
  (typeof CONSENT_TRANSITION)[keyof typeof CONSENT_TRANSITION];

export function resolveConsentTransition(
  currentAction: GuardianConsentAction | null,
  requestedAction: GuardianConsentAction,
): ConsentTransition {
  switch (requestedAction) {
    case GuardianConsentAction.DECLARED:
      return currentAction === GuardianConsentAction.DECLARED
        ? CONSENT_TRANSITION.UNCHANGED
        : CONSENT_TRANSITION.APPEND;

    case GuardianConsentAction.WITHDRAWN:
      if (currentAction === null) {
        throw new ConflictException('No previous consent declaration exists');
      }

      return currentAction === GuardianConsentAction.WITHDRAWN
        ? CONSENT_TRANSITION.UNCHANGED
        : CONSENT_TRANSITION.APPEND;

    default:
      throw new ConflictException('Unsupported consent transition');
  }
}
