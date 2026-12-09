import { describe, expect, it } from 'vitest';

import { RoleCode } from '../../../generated/prisma/enums.js';

import {
  ROLE_CATALOG,
  PERMISSION_CATALOG,
} from './authorization-catalog.constants.js';

import { IDENTITY_ROLE_CATALOG } from './role-catalog.constants.js';

import { IDENTITY_PERMISSION_CATALOG } from './permission-catalog.constants.js';

import { IDENTITY_PERMISSION } from './permission.constants.js';

describe('Authorization catalog consistency', () => {
  it('uses one canonical role catalog', () => {
    expect(ROLE_CATALOG).toBe(IDENTITY_ROLE_CATALOG);
  });

  it('uses one canonical permission catalog', () => {
    expect(PERMISSION_CATALOG).toBe(IDENTITY_PERMISSION_CATALOG);
  });

  it('preserves least-privilege administrator defaults', () => {
    const admin = ROLE_CATALOG.find((role) => role.code === RoleCode.ADMIN);

    expect(admin?.permissions).toEqual([
      IDENTITY_PERMISSION.CURRICULUM_READ,
      IDENTITY_PERMISSION.ROLE_READ,
      IDENTITY_PERMISSION.PERMISSION_READ,
    ]);
  });

  it.each([
    RoleCode.CONTENT_MANAGER,
    RoleCode.CONTENT_REVIEWER,
    RoleCode.EXAM_MANAGER,
    RoleCode.SUPPORT_AGENT,
  ])('does not automatically elevate %s', (code) => {
    const role = ROLE_CATALOG.find((item) => item.code === code);

    expect(role?.permissions).toEqual([]);
  });

  it('contains only registered default permissions', () => {
    const registered = new Set<string>(Object.values(IDENTITY_PERMISSION));

    for (const role of ROLE_CATALOG) {
      for (const permission of role.permissions) {
        expect(registered.has(permission)).toBe(true);
      }
    }
  });
});
