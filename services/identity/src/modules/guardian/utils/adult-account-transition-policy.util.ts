import { ForbiddenException } from '@nestjs/common';

export const ADULT_ACCOUNT_TRANSITION_ERROR = Object.freeze({
  POLICY_NOT_APPROVED: 'Adult account transition is not currently available',
});

export function assertAdultAccountTransitionEnabled(): never {
  throw new ForbiddenException(
    ADULT_ACCOUNT_TRANSITION_ERROR.POLICY_NOT_APPROVED,
  );
}
