import { ConflictException, ForbiddenException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { RoleCode, UserStatus } from '../../../generated/prisma/enums.js';

import {
  assertAccountLifecycleTarget,
  assertSuperAdminSuspensionAllowed,
  resolveSuspensionTransition,
} from './account-lifecycle-policy.util.js';

describe('Account lifecycle policy', () => {
  const actorId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

  const targetId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

  it.each([
    RoleCode.STUDENT,
    RoleCode.PARENT,
    RoleCode.CONTENT_MANAGER,
    RoleCode.CONTENT_REVIEWER,
    RoleCode.EXAM_MANAGER,
    RoleCode.SUPPORT_AGENT,
  ])('allows ADMIN to manage %s', (role) => {
    expect(() =>
      assertAccountLifecycleTarget(actorId, targetId, [RoleCode.ADMIN], [role]),
    ).not.toThrow();
  });

  it.each([RoleCode.ADMIN, RoleCode.SUPER_ADMIN])(
    'prevents ADMIN from managing %s',
    (role) => {
      expect(() =>
        assertAccountLifecycleTarget(
          actorId,
          targetId,
          [RoleCode.ADMIN],
          [RoleCode.STUDENT, role],
        ),
      ).toThrow(ForbiddenException);
    },
  );

  it.each([RoleCode.ADMIN, RoleCode.SUPER_ADMIN])(
    'allows SUPER_ADMIN to manage %s',
    (role) => {
      expect(() =>
        assertAccountLifecycleTarget(
          actorId,
          targetId,
          [RoleCode.SUPER_ADMIN],
          [role],
        ),
      ).not.toThrow();
    },
  );

  it.each([RoleCode.ADMIN, RoleCode.SUPER_ADMIN])(
    'prevents self-modification for %s',
    (role) => {
      expect(() =>
        assertAccountLifecycleTarget(
          actorId,
          actorId.toUpperCase(),
          [role],
          [role],
        ),
      ).toThrow(ForbiddenException);
    },
  );

  it('rejects ordinary actors', () => {
    expect(() =>
      assertAccountLifecycleTarget(
        actorId,
        targetId,
        [RoleCode.STUDENT],
        [RoleCode.PARENT],
      ),
    ).toThrow(ForbiddenException);
  });

  it('rejects actors without roles', () => {
    expect(() =>
      assertAccountLifecycleTarget(actorId, targetId, [], [RoleCode.STUDENT]),
    ).toThrow(ForbiddenException);
  });

  it('allows suspension of ACTIVE accounts', () => {
    expect(resolveSuspensionTransition(UserStatus.ACTIVE)).toBe(true);
  });

  it('makes repeated suspension idempotent', () => {
    expect(resolveSuspensionTransition(UserStatus.SUSPENDED)).toBe(false);
  });

  it.each([UserStatus.DEACTIVATED, UserStatus.PENDING_VERIFICATION])(
    'rejects suspension from %s',
    (status) => {
      expect(() => resolveSuspensionTransition(status)).toThrow(
        ConflictException,
      );
    },
  );

  it('protects the last eligible SUPER_ADMIN', () => {
    expect(() =>
      assertSuperAdminSuspensionAllowed([RoleCode.SUPER_ADMIN], 0),
    ).toThrow(ConflictException);
  });

  it('allows suspension when another eligible SUPER_ADMIN exists', () => {
    expect(() =>
      assertSuperAdminSuspensionAllowed([RoleCode.SUPER_ADMIN], 1),
    ).not.toThrow();
  });

  it('does not apply SUPER_ADMIN protection to ordinary accounts', () => {
    expect(() =>
      assertSuperAdminSuspensionAllowed([RoleCode.STUDENT], 0),
    ).not.toThrow();
  });
});
