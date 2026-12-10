import { ForbiddenException, UnauthorizedException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { RoleCode, UserStatus } from '../../../generated/prisma/enums.js';

import { IDENTITY_PERMISSION } from '../../authorization/constants/permission.constants.js';

import {
  GUARDIAN_OPERATION,
  GUARDIAN_OPERATION_PERMISSION,
} from '../constants/guardian-permissions.constants.js';

import {
  assertGuardianOperation,
  type GuardianAuthorizationContext,
} from './guardian-authorization-policy.util.js';

const consentOperations = [
  {
    operation: GUARDIAN_OPERATION.CONSENT_READ,
    permission: IDENTITY_PERMISSION.GUARDIAN_CONSENT_READ,
  },
  {
    operation: GUARDIAN_OPERATION.CONSENT_DECLARE,
    permission: IDENTITY_PERMISSION.GUARDIAN_CONSENT_DECLARE,
  },
  {
    operation: GUARDIAN_OPERATION.CONSENT_WITHDRAW,
    permission: IDENTITY_PERMISSION.GUARDIAN_CONSENT_WITHDRAW,
  },
  {
    operation: GUARDIAN_OPERATION.AUDIT_READ,
    permission: IDENTITY_PERMISSION.GUARDIAN_AUDIT_READ,
  },
] as const;

function createContext(
  permissions: readonly string[],
  overrides: Partial<GuardianAuthorizationContext> = {},
): GuardianAuthorizationContext {
  return {
    status: UserStatus.ACTIVE,
    deletedAt: null,
    emailVerifiedAt: new Date(),
    hasCredential: true,
    hasActiveSession: true,
    roles: [RoleCode.PARENT],
    permissions,
    ...overrides,
  };
}

describe('Guardian consent and audit authorization', () => {
  describe.each(consentOperations)(
    '$operation',
    ({ operation, permission }) => {
      it('maps to its exact permission', () => {
        expect(GUARDIAN_OPERATION_PERMISSION[operation]).toBe(permission);
      });

      it('allows a guardian with the exact permission', () => {
        expect(() =>
          assertGuardianOperation(createContext([permission]), operation),
        ).not.toThrow();
      });

      it('rejects missing permissions', () => {
        expect(() =>
          assertGuardianOperation(createContext([]), operation),
        ).toThrow(ForbiddenException);
      });

      it('rejects the legacy manage permission alone', () => {
        expect(() =>
          assertGuardianOperation(
            createContext([IDENTITY_PERMISSION.GUARDIAN_CHILDREN_MANAGE]),
            operation,
          ),
        ).toThrow(ForbiddenException);
      });

      it('rejects all other guardian permissions alone', () => {
        const otherPermissions = Object.values(
          GUARDIAN_OPERATION_PERMISSION,
        ).filter((code) => code !== permission);

        expect(() =>
          assertGuardianOperation(createContext(otherPermissions), operation),
        ).toThrow(ForbiddenException);
      });

      it.each([RoleCode.STUDENT, RoleCode.ADMIN, RoleCode.SUPER_ADMIN])(
        'rejects role %s without the Parent role',
        (role) => {
          expect(() =>
            assertGuardianOperation(
              createContext([permission], {
                roles: [role],
              }),
              operation,
            ),
          ).toThrow(ForbiddenException);
        },
      );

      it('rejects a revoked guardian session', () => {
        expect(() =>
          assertGuardianOperation(
            createContext([permission], {
              hasActiveSession: false,
            }),
            operation,
          ),
        ).toThrow(UnauthorizedException);
      });

      it('rejects a suspended guardian', () => {
        expect(() =>
          assertGuardianOperation(
            createContext([permission], {
              status: UserStatus.SUSPENDED,
            }),
            operation,
          ),
        ).toThrow(UnauthorizedException);
      });

      it('rejects a deleted guardian', () => {
        expect(() =>
          assertGuardianOperation(
            createContext([permission], {
              deletedAt: new Date(),
            }),
            operation,
          ),
        ).toThrow(UnauthorizedException);
      });

      it('rejects an unverified guardian', () => {
        expect(() =>
          assertGuardianOperation(
            createContext([permission], {
              emailVerifiedAt: null,
            }),
            operation,
          ),
        ).toThrow(UnauthorizedException);
      });

      it('rejects a guardian without credentials', () => {
        expect(() =>
          assertGuardianOperation(
            createContext([permission], {
              hasCredential: false,
            }),
            operation,
          ),
        ).toThrow(UnauthorizedException);
      });
    },
  );
});
