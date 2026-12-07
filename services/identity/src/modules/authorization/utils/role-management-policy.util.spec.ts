import { describe, expect, it } from 'vitest';

import { RoleCode } from '../../../generated/prisma/enums.js';

import {
  canManageRole,
  canManageTarget,
  isAdministrativeRole,
  isSelfModification,
} from './role-management-policy.util.js';

describe('Role management policy', () => {
  describe('Administrative roles', () => {
    it.each([RoleCode.ADMIN, RoleCode.SUPER_ADMIN])(
      'recognizes %s as administrative',
      (role) => {
        expect(isAdministrativeRole(role)).toBe(true);
      },
    );

    it.each([
      RoleCode.STUDENT,
      RoleCode.PARENT,
      RoleCode.CONTENT_MANAGER,
      RoleCode.CONTENT_REVIEWER,
      RoleCode.EXAM_MANAGER,
      RoleCode.SUPPORT_AGENT,
    ])('does not recognize %s as administrative', (role) => {
      expect(isAdministrativeRole(role)).toBe(false);
    });
  });

  describe('Role management', () => {
    it.each([
      RoleCode.STUDENT,
      RoleCode.PARENT,
      RoleCode.CONTENT_MANAGER,
      RoleCode.CONTENT_REVIEWER,
      RoleCode.EXAM_MANAGER,
      RoleCode.SUPPORT_AGENT,
    ])('allows ADMIN to manage %s', (role) => {
      expect(canManageRole([RoleCode.ADMIN], role)).toBe(true);
    });

    it.each([RoleCode.ADMIN, RoleCode.SUPER_ADMIN])(
      'prevents ADMIN from managing %s',
      (role) => {
        expect(canManageRole([RoleCode.ADMIN], role)).toBe(false);
      },
    );

    it.each(Object.values(RoleCode))(
      'allows SUPER_ADMIN to manage %s',
      (role) => {
        expect(canManageRole([RoleCode.SUPER_ADMIN], role)).toBe(true);
      },
    );

    it.each([
      RoleCode.STUDENT,
      RoleCode.PARENT,
      RoleCode.SUPPORT_AGENT,
      RoleCode.CONTENT_MANAGER,
      RoleCode.CONTENT_REVIEWER,
      RoleCode.EXAM_MANAGER,
    ])('prevents %s from managing roles', (role) => {
      expect(canManageRole([role], RoleCode.STUDENT)).toBe(false);
    });

    it('rejects actors without roles', () => {
      expect(canManageRole([], RoleCode.STUDENT)).toBe(false);
    });

    it('supports actors with multiple roles', () => {
      expect(
        canManageRole(
          [RoleCode.STUDENT, RoleCode.ADMIN],

          RoleCode.CONTENT_MANAGER,
        ),
      ).toBe(true);
    });
  });

  describe('Target management', () => {
    it('allows ADMIN to manage ordinary users', () => {
      expect(
        canManageTarget(
          [RoleCode.ADMIN],

          [RoleCode.STUDENT, RoleCode.PARENT],
        ),
      ).toBe(true);
    });

    it('allows ADMIN to manage users without roles', () => {
      expect(canManageTarget([RoleCode.ADMIN], [])).toBe(true);
    });

    it('prevents ADMIN from managing another ADMIN', () => {
      expect(canManageTarget([RoleCode.ADMIN], [RoleCode.ADMIN])).toBe(false);
    });

    it('prevents ADMIN from managing SUPER_ADMIN', () => {
      expect(canManageTarget([RoleCode.ADMIN], [RoleCode.SUPER_ADMIN])).toBe(
        false,
      );
    });

    it('rejects privileged targets with multiple roles', () => {
      expect(
        canManageTarget(
          [RoleCode.ADMIN],

          [RoleCode.STUDENT, RoleCode.SUPER_ADMIN],
        ),
      ).toBe(false);
    });

    it('allows SUPER_ADMIN to manage ADMIN', () => {
      expect(canManageTarget([RoleCode.SUPER_ADMIN], [RoleCode.ADMIN])).toBe(
        true,
      );
    });

    it('allows SUPER_ADMIN to manage another SUPER_ADMIN', () => {
      expect(
        canManageTarget([RoleCode.SUPER_ADMIN], [RoleCode.SUPER_ADMIN]),
      ).toBe(true);
    });

    it('rejects non-administrative actors', () => {
      expect(canManageTarget([RoleCode.STUDENT], [RoleCode.STUDENT])).toBe(
        false,
      );
    });

    it('rejects actors without roles', () => {
      expect(canManageTarget([], [])).toBe(false);
    });
  });

  describe('Self modification', () => {
    const userId = 'aabbccdd-1234-4567-8123-123456789abc';

    it('detects identical identifiers', () => {
      expect(isSelfModification(userId, userId)).toBe(true);
    });

    it('detects case-insensitive UUID equality', () => {
      expect(isSelfModification(userId, userId.toUpperCase())).toBe(true);
    });

    it('allows different identifiers', () => {
      expect(
        isSelfModification(
          userId,

          'aabbccdd-1234-4567-8123-123456789abd',
        ),
      ).toBe(false);
    });
  });
});
