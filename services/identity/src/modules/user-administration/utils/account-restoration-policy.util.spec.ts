import { ConflictException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { UserStatus } from '../../../generated/prisma/enums.js';

import { resolveRestorationStatus } from './account-restoration-policy.util.js';

describe('Account restoration policy', () => {
  const eligible = {
    email: 'learner@example.test',
    emailVerifiedAt: new Date('2026-01-01T00:00:00Z'),
    hasCredential: true,
  };

  it('restores eligible active accounts', () => {
    expect(resolveRestorationStatus(UserStatus.ACTIVE, eligible)).toBe(
      UserStatus.ACTIVE,
    );
  });

  it('does not activate previously suspended accounts', () => {
    expect(resolveRestorationStatus(UserStatus.SUSPENDED, eligible)).toBe(
      UserStatus.SUSPENDED,
    );
  });

  it('preserves deactivated status', () => {
    expect(resolveRestorationStatus(UserStatus.DEACTIVATED, eligible)).toBe(
      UserStatus.DEACTIVATED,
    );
  });

  it('fails closed when previous status is missing', () => {
    expect(resolveRestorationStatus(null, eligible)).toBe(
      UserStatus.DEACTIVATED,
    );
  });

  it('rejects activation without an email', () => {
    expect(() =>
      resolveRestorationStatus(UserStatus.ACTIVE, {
        ...eligible,
        email: null,
      }),
    ).toThrow(ConflictException);
  });

  it('rejects activation without verified email ownership', () => {
    expect(() =>
      resolveRestorationStatus(UserStatus.ACTIVE, {
        ...eligible,
        emailVerifiedAt: null,
      }),
    ).toThrow(ConflictException);
  });

  it('rejects activation without credentials', () => {
    expect(() =>
      resolveRestorationStatus(UserStatus.ACTIVE, {
        ...eligible,
        hasCredential: false,
      }),
    ).toThrow(ConflictException);
  });

  it('rejects invalid verification timestamps', () => {
    expect(() =>
      resolveRestorationStatus(UserStatus.ACTIVE, {
        ...eligible,
        emailVerifiedAt: new Date('invalid'),
      }),
    ).toThrow(ConflictException);
  });

  it('restores pending accounts without activating them', () => {
    expect(
      resolveRestorationStatus(UserStatus.PENDING_VERIFICATION, {
        ...eligible,
        emailVerifiedAt: null,
        hasCredential: false,
      }),
    ).toBe(UserStatus.PENDING_VERIFICATION);
  });

  it('rejects inconsistent pending verification metadata', () => {
    expect(() =>
      resolveRestorationStatus(UserStatus.PENDING_VERIFICATION, eligible),
    ).toThrow(ConflictException);
  });

  it('rejects pending accounts without an email', () => {
    expect(() =>
      resolveRestorationStatus(UserStatus.PENDING_VERIFICATION, {
        email: null,
        emailVerifiedAt: null,
        hasCredential: false,
      }),
    ).toThrow(ConflictException);
  });
});
