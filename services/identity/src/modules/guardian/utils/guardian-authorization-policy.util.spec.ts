import { ForbiddenException, UnauthorizedException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import {
  GuardianChildRelationshipStatus,
  RoleCode,
  UserStatus,
} from '../../../generated/prisma/enums.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

import {
  GUARDIAN_OPERATION,
  GUARDIAN_OPERATION_PERMISSION,
} from '../constants/guardian-permissions.constants.js';

import {
  assertGuardianOperation,
  hasActiveGuardianRelationship,
  type GuardianAuthorizationContext,
  type GuardianRelationshipContext,
} from './guardian-authorization-policy.util.js';

function context(
  overrides: Partial<GuardianAuthorizationContext> = {},
): GuardianAuthorizationContext {
  return {
    status: UserStatus.ACTIVE,
    deletedAt: null,
    emailVerifiedAt: new Date(),
    hasCredential: true,
    hasActiveSession: true,
    roles: [RoleCode.PARENT],
    permissions: Object.values(GUARDIAN_OPERATION_PERMISSION),
    ...overrides,
  };
}

describe('Guardian operation authorization', () => {
  it.each(Object.values(GUARDIAN_OPERATION))(
    'permits authorized operation %s',
    (operation) => {
      expect(() => assertGuardianOperation(context(), operation)).not.toThrow();
    },
  );

  it.each(Object.values(GUARDIAN_OPERATION))(
    'rejects operation %s without its permission',
    (operation) => {
      const permission = GUARDIAN_OPERATION_PERMISSION[operation];

      const permissions = Object.values(GUARDIAN_OPERATION_PERMISSION).filter(
        (value) => value !== permission,
      );

      expect(() =>
        assertGuardianOperation(context({ permissions }), operation),
      ).toThrow(ForbiddenException);
    },
  );

  it.each([
    UserStatus.PENDING_VERIFICATION,
    UserStatus.SUSPENDED,
    UserStatus.DEACTIVATED,
  ])('rejects guardian status %s', (status) => {
    expect(() =>
      assertGuardianOperation(context({ status }), GUARDIAN_OPERATION.READ),
    ).toThrow(UnauthorizedException);
  });

  it('rejects deleted guardians', () => {
    expect(() =>
      assertGuardianOperation(
        context({ deletedAt: new Date() }),
        GUARDIAN_OPERATION.READ,
      ),
    ).toThrow(UnauthorizedException);
  });

  it('rejects unverified guardians', () => {
    expect(() =>
      assertGuardianOperation(
        context({ emailVerifiedAt: null }),
        GUARDIAN_OPERATION.READ,
      ),
    ).toThrow(UnauthorizedException);
  });

  it('rejects guardians without credentials', () => {
    expect(() =>
      assertGuardianOperation(
        context({ hasCredential: false }),
        GUARDIAN_OPERATION.READ,
      ),
    ).toThrow(UnauthorizedException);
  });

  it('rejects inactive sessions', () => {
    expect(() =>
      assertGuardianOperation(
        context({ hasActiveSession: false }),
        GUARDIAN_OPERATION.READ,
      ),
    ).toThrow(UnauthorizedException);
  });

  it.each([RoleCode.STUDENT, RoleCode.ADMIN, RoleCode.SUPER_ADMIN])(
    'rejects non-guardian role %s',
    (role) => {
      expect(() =>
        assertGuardianOperation(
          context({ roles: [role] }),
          GUARDIAN_OPERATION.READ,
        ),
      ).toThrow(ForbiddenException);
    },
  );

  it('does not treat legacy manage as create permission', () => {
    expect(() =>
      assertGuardianOperation(
        context({
          permissions: [IDENTITY_PERMISSION.GUARDIAN_CHILDREN_MANAGE],
        }),
        GUARDIAN_OPERATION.CREATE,
      ),
    ).toThrow(ForbiddenException);
  });

  it.each([
    IDENTITY_PERMISSION.GUARDIAN_CHILDREN_READ,
    IDENTITY_PERMISSION.GUARDIAN_CHILDREN_MANAGE,
    IDENTITY_PERMISSION.GUARDIAN_CHILDREN_CREATE,
    IDENTITY_PERMISSION.GUARDIAN_CHILDREN_UPDATE,
    IDENTITY_PERMISSION.GUARDIAN_CHILDREN_DELETE,
    IDENTITY_PERMISSION.GUARDIAN_CHILDREN_RESTORE,
  ])('does not authorize deleted-child listing with %s alone', (permission) => {
    expect(() =>
      assertGuardianOperation(
        context({ permissions: [permission] }),
        GUARDIAN_OPERATION.DELETED_LIST,
      ),
    ).toThrow(ForbiddenException);
  });

  it('allows deleted-child listing without ordinary read permission', () => {
    expect(() =>
      assertGuardianOperation(
        context({
          permissions: [IDENTITY_PERMISSION.GUARDIAN_CHILDREN_DELETED_LIST],
        }),
        GUARDIAN_OPERATION.DELETED_LIST,
      ),
    ).not.toThrow();
  });

  it('allows a parent with an additional stakeholder role', () => {
    expect(() =>
      assertGuardianOperation(
        context({
          roles: [RoleCode.PARENT, RoleCode.CONTENT_MANAGER],
        }),
        GUARDIAN_OPERATION.READ,
      ),
    ).not.toThrow();
  });
});

describe('Guardian relationship authorization', () => {
  function relationship(
    overrides: Partial<GuardianRelationshipContext> = {},
  ): GuardianRelationshipContext {
    return {
      guardianUserId: 'guardian-1',
      childUserId: 'child-1',
      status: GuardianChildRelationshipStatus.ACTIVE,
      endedAt: null,
      ...overrides,
    };
  }

  it('accepts an active owned relationship', () => {
    expect(
      hasActiveGuardianRelationship('guardian-1', 'child-1', relationship()),
    ).toBe(true);
  });

  it('rejects a missing relationship', () => {
    expect(hasActiveGuardianRelationship('guardian-1', 'child-1', null)).toBe(
      false,
    );
  });

  it('rejects another guardian', () => {
    expect(
      hasActiveGuardianRelationship('guardian-2', 'child-1', relationship()),
    ).toBe(false);
  });

  it('rejects another child', () => {
    expect(
      hasActiveGuardianRelationship('guardian-1', 'child-2', relationship()),
    ).toBe(false);
  });

  it('rejects ended relationships', () => {
    expect(
      hasActiveGuardianRelationship(
        'guardian-1',
        'child-1',
        relationship({
          status: GuardianChildRelationshipStatus.ENDED,
          endedAt: new Date(),
        }),
      ),
    ).toBe(false);
  });

  it('rejects inconsistent termination metadata', () => {
    expect(
      hasActiveGuardianRelationship(
        'guardian-1',
        'child-1',
        relationship({
          endedAt: new Date(),
        }),
      ),
    ).toBe(false);
  });

  it('rejects self relationships', () => {
    expect(
      hasActiveGuardianRelationship(
        'guardian-1',
        'guardian-1',
        relationship({
          childUserId: 'guardian-1',
        }),
      ),
    ).toBe(false);
  });
});
