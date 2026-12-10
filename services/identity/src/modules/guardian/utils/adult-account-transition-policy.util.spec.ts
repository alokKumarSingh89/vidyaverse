import { ForbiddenException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import {
  ADULT_ACCOUNT_TRANSITION_ERROR,
  assertAdultAccountTransitionEnabled,
} from './adult-account-transition-policy.util.js';

describe('Adult account transition policy', () => {
  it('fails closed while transition policy is unapproved', () => {
    expect(assertAdultAccountTransitionEnabled).toThrow(ForbiddenException);
  });

  it('returns a stable public error message', () => {
    expect(assertAdultAccountTransitionEnabled).toThrow(
      ADULT_ACCOUNT_TRANSITION_ERROR.POLICY_NOT_APPROVED,
    );
  });

  it('does not expose internal verification details', () => {
    expect(ADULT_ACCOUNT_TRANSITION_ERROR.POLICY_NOT_APPROVED).toBe(
      'Adult account transition is not currently available',
    );
  });

  it('keeps policy error constants immutable', () => {
    expect(Object.isFrozen(ADULT_ACCOUNT_TRANSITION_ERROR)).toBe(true);
  });
});
