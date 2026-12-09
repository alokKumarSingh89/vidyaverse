import { ForbiddenException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { RoleCode } from '../../../generated/prisma/enums.js';

import { assertAccountLifecyclePermissionBoundary } from './account-lifecycle-policy.util.js';

describe('Account lifecycle permission boundary', () => {
  const admin = {
    roles: [RoleCode.ADMIN],
    permissions: [
      'identity.user.suspend',
      'identity.user.reactivate',
      'curriculum.read',
    ],
  };

  it('allows a target with a subset of actor permissions', () => {
    expect(() =>
      assertAccountLifecyclePermissionBoundary(admin, {
        roles: [RoleCode.STUDENT],
        permissions: ['curriculum.read'],
      }),
    ).not.toThrow();
  });

  it('allows a target without permissions', () => {
    expect(() =>
      assertAccountLifecyclePermissionBoundary(admin, {
        roles: [RoleCode.STUDENT],
        permissions: [],
      }),
    ).not.toThrow();
  });

  it('rejects a privileged content manager', () => {
    expect(() =>
      assertAccountLifecyclePermissionBoundary(admin, {
        roles: [RoleCode.CONTENT_MANAGER],
        permissions: ['curriculum.publish'],
      }),
    ).toThrow(ForbiddenException);
  });

  it('rejects permissions outside actor authority', () => {
    expect(() =>
      assertAccountLifecyclePermissionBoundary(admin, {
        roles: [RoleCode.PARENT],
        permissions: ['curriculum.read', 'curriculum.publish'],
      }),
    ).toThrow(ForbiddenException);
  });

  it('does not treat prefixes as wildcard permissions', () => {
    expect(() =>
      assertAccountLifecyclePermissionBoundary(
        {
          roles: [RoleCode.ADMIN],
          permissions: ['curriculum'],
        },
        {
          roles: [RoleCode.CONTENT_MANAGER],
          permissions: ['curriculum.publish'],
        },
      ),
    ).toThrow(ForbiddenException);
  });

  it('allows super administrator authority', () => {
    expect(() =>
      assertAccountLifecyclePermissionBoundary(
        {
          roles: [RoleCode.SUPER_ADMIN],
          permissions: [],
        },
        {
          roles: [RoleCode.ADMIN],
          permissions: ['curriculum.publish'],
        },
      ),
    ).not.toThrow();
  });

  it('rejects non-administrative actors', () => {
    expect(() =>
      assertAccountLifecyclePermissionBoundary(
        {
          roles: [RoleCode.CONTENT_MANAGER],
          permissions: ['curriculum.read'],
        },
        {
          roles: [RoleCode.STUDENT],
          permissions: ['curriculum.read'],
        },
      ),
    ).toThrow(ForbiddenException);
  });
});
