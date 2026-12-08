import { describe, expect, it } from 'vitest';

import { BadRequestException, ForbiddenException } from '@nestjs/common';

import { RoleCode } from '../../../generated/prisma/enums.js';

import {
  assertCanManageRolePermissions,
  normalizePermissionCodes,
} from './role-permission-policy.util.js';

describe('Role permission management policy', () => {
  it('allows super administrators to manage ADMIN', () => {
    expect(() =>
      assertCanManageRolePermissions([RoleCode.SUPER_ADMIN], RoleCode.ADMIN),
    ).not.toThrow();
  });

  it('allows management of content roles', () => {
    expect(() =>
      assertCanManageRolePermissions(
        [RoleCode.SUPER_ADMIN],
        RoleCode.CONTENT_MANAGER,
      ),
    ).not.toThrow();
  });

  it('protects the SUPER_ADMIN role', () => {
    expect(() =>
      assertCanManageRolePermissions(
        [RoleCode.SUPER_ADMIN],
        RoleCode.SUPER_ADMIN,
      ),
    ).toThrow(ForbiddenException);
  });

  it.each([
    RoleCode.ADMIN,
    RoleCode.STUDENT,
    RoleCode.PARENT,
    RoleCode.CONTENT_MANAGER,
    RoleCode.CONTENT_REVIEWER,
    RoleCode.EXAM_MANAGER,
    RoleCode.SUPPORT_AGENT,
  ])('rejects permission management by %s', (role) => {
    expect(() =>
      assertCanManageRolePermissions([role], RoleCode.ADMIN),
    ).toThrow(ForbiddenException);
  });

  it('rejects actors without roles', () => {
    expect(() => assertCanManageRolePermissions([], RoleCode.ADMIN)).toThrow(
      ForbiddenException,
    );
  });

  it('normalizes permission ordering', () => {
    expect(
      normalizePermissionCodes(['curriculum.update', 'curriculum.create']),
    ).toEqual(['curriculum.create', 'curriculum.update']);
  });

  it('accepts an empty permission collection', () => {
    expect(normalizePermissionCodes([])).toEqual([]);
  });

  it('rejects duplicate permissions', () => {
    expect(() =>
      normalizePermissionCodes(['curriculum.read', 'curriculum.read']),
    ).toThrow(BadRequestException);
  });

  it.each([
    '',
    'CURRICULUM.READ',
    'curriculum read',
    '../curriculum',
    ' curriculum.read',
  ])('rejects invalid permission code %s', (code) => {
    expect(() => normalizePermissionCodes([code])).toThrow(BadRequestException);
  });

  it('rejects oversized permission collections', () => {
    expect(() =>
      normalizePermissionCodes(
        Array.from({ length: 501 }, (_, index) => `permission.${index}`),
      ),
    ).toThrow(BadRequestException);
  });
});
