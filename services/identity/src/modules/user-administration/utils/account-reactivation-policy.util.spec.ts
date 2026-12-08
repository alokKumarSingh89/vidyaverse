import { ConflictException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { UserStatus } from '../../../generated/prisma/enums.js';

import {
  assertReactivationEligibility,
  resolveReactivationTransition,
} from './account-reactivation-policy.util.js';

describe('Account reactivation policy', () => {
  it('allows suspended accounts to be reactivated', () => {
    expect(resolveReactivationTransition(UserStatus.SUSPENDED)).toBe(true);
  });

  it('makes repeated reactivation idempotent', () => {
    expect(resolveReactivationTransition(UserStatus.ACTIVE)).toBe(false);
  });

  it.each([UserStatus.DEACTIVATED, UserStatus.PENDING_VERIFICATION])(
    'rejects invalid status %s',
    (status) => {
      expect(() => resolveReactivationTransition(status)).toThrow(
        ConflictException,
      );
    },
  );

  it('accepts verified accounts with credentials', () => {
    expect(() =>
      assertReactivationEligibility({
        emailVerifiedAt: new Date(),
        hasCredential: true,
      }),
    ).not.toThrow();
  });

  it('rejects unverified accounts', () => {
    expect(() =>
      assertReactivationEligibility({
        emailVerifiedAt: null,
        hasCredential: true,
      }),
    ).toThrow(ConflictException);
  });

  it('rejects accounts without credentials', () => {
    expect(() =>
      assertReactivationEligibility({
        emailVerifiedAt: new Date(),
        hasCredential: false,
      }),
    ).toThrow(ConflictException);
  });

  it('rejects invalid verification dates', () => {
    expect(() =>
      assertReactivationEligibility({
        emailVerifiedAt: new Date('invalid'),
        hasCredential: true,
      }),
    ).toThrow(ConflictException);
  });
});
