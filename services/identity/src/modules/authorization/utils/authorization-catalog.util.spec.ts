import { describe, expect, it } from 'vitest';

import {
  PERMISSION_CATALOG,
  ROLE_CATALOG,
  type RoleDefinition,
} from '../constants/authorization-catalog.constants.js';

import {
  IDENTITY_PERMISSION,
  type IdentityPermission,
} from '../constants/permission.constants.js';

import {
  IDENTITY_ROLE,
  type IdentityRole,
} from '../constants/role.constants.js';

import { validateAuthorizationCatalog } from './authorization-catalog.util.js';

describe('Authorization catalog', () => {
  function permissionsFor(code: IdentityRole): readonly IdentityPermission[] {
    const role = ROLE_CATALOG.find((item) => item.code === code);

    if (!role) {
      throw new Error(`Missing role: ${code}`);
    }

    return role.permissions;
  }

  it('validates the complete catalog', () => {
    expect(() => validateAuthorizationCatalog()).not.toThrow();
  });

  it('contains all eight roles', () => {
    expect(ROLE_CATALOG).toHaveLength(8);
  });

  it('contains all seventy-three permissions', () => {
    expect(PERMISSION_CATALOG).toHaveLength(74);
  });

  it('preserves existing student permissions', () => {
    expect(permissionsFor(IDENTITY_ROLE.STUDENT)).toEqual([
      IDENTITY_PERMISSION.PROFILE_READ_SELF,

      IDENTITY_PERMISSION.PROFILE_UPDATE_SELF,

      IDENTITY_PERMISSION.LEARNING_ACCESS,
    ]);
  });

  it('preserves existing parent permissions', () => {
    expect(permissionsFor(IDENTITY_ROLE.PARENT)).toEqual([
      IDENTITY_PERMISSION.PROFILE_READ_SELF,

      IDENTITY_PERMISSION.PROFILE_UPDATE_SELF,

      IDENTITY_PERMISSION.GUARDIAN_CHILDREN_READ,

      IDENTITY_PERMISSION.GUARDIAN_CHILDREN_MANAGE,
      IDENTITY_PERMISSION.GUARDIAN_CHILDREN_CREATE,
      IDENTITY_PERMISSION.GUARDIAN_CHILDREN_UPDATE,
      IDENTITY_PERMISSION.GUARDIAN_CHILDREN_DELETE,
      IDENTITY_PERMISSION.GUARDIAN_CHILDREN_RESTORE,
      IDENTITY_PERMISSION.GUARDIAN_CHILDREN_DELETED_LIST,
      IDENTITY_PERMISSION.GUARDIAN_CONSENT_READ,
      IDENTITY_PERMISSION.GUARDIAN_CONSENT_DECLARE,
      IDENTITY_PERMISSION.GUARDIAN_CONSENT_WITHDRAW,
      IDENTITY_PERMISSION.GUARDIAN_AUDIT_READ,
    ]);
  });

  it('allows administrators to read roles', () => {
    expect(permissionsFor(IDENTITY_ROLE.ADMIN)).toContain(
      IDENTITY_PERMISSION.ROLE_READ,
    );
  });

  it('does not allow administrators to assign roles', () => {
    expect(permissionsFor(IDENTITY_ROLE.ADMIN)).not.toContain(
      IDENTITY_PERMISSION.ROLE_ASSIGN,
    );
  });

  it('does not allow administrators to revoke roles', () => {
    expect(permissionsFor(IDENTITY_ROLE.ADMIN)).not.toContain(
      IDENTITY_PERMISSION.ROLE_REVOKE,
    );
  });

  it('explicitly grants role assignment to super administrators', () => {
    expect(permissionsFor(IDENTITY_ROLE.SUPER_ADMIN)).toContain(
      IDENTITY_PERMISSION.ROLE_ASSIGN,
    );
  });

  it('explicitly grants role revocation to super administrators', () => {
    expect(permissionsFor(IDENTITY_ROLE.SUPER_ADMIN)).toContain(
      IDENTITY_PERMISSION.ROLE_REVOKE,
    );
  });

  it.each([
    IDENTITY_ROLE.STUDENT,

    IDENTITY_ROLE.PARENT,

    IDENTITY_ROLE.CONTENT_MANAGER,

    IDENTITY_ROLE.EXAM_MANAGER,

    IDENTITY_ROLE.CONTENT_REVIEWER,

    IDENTITY_ROLE.SUPPORT_AGENT,
  ])('does not grant administrative permissions to %s', (role) => {
    expect(
      permissionsFor(role).some((code) => code.startsWith('identity:')),
    ).toBe(false);
  });

  it('rejects duplicate permission definitions', () => {
    expect(() =>
      validateAuthorizationCatalog([
        ...PERMISSION_CATALOG,

        PERMISSION_CATALOG[0],
      ]),
    ).toThrow('Duplicate permission code');
  });

  it('rejects missing permission definitions', () => {
    expect(() =>
      validateAuthorizationCatalog(PERMISSION_CATALOG.slice(1)),
    ).toThrow('Missing permission definition');
  });

  it('rejects unknown permission definitions', () => {
    expect(() =>
      validateAuthorizationCatalog([
        ...PERMISSION_CATALOG,

        {
          code: 'unknown.permission' as IdentityPermission,

          name: 'Unknown permission',
        },
      ]),
    ).toThrow('Unknown permission code');
  });

  it('rejects duplicate role definitions', () => {
    expect(() =>
      validateAuthorizationCatalog(
        PERMISSION_CATALOG,

        [...ROLE_CATALOG, ROLE_CATALOG[0]],
      ),
    ).toThrow('Duplicate role code');
  });

  it('rejects missing role definitions', () => {
    expect(() =>
      validateAuthorizationCatalog(
        PERMISSION_CATALOG,

        ROLE_CATALOG.slice(1),
      ),
    ).toThrow('Missing role definition');
  });

  it('rejects unknown role definitions', () => {
    expect(() =>
      validateAuthorizationCatalog(
        PERMISSION_CATALOG,

        [
          ...ROLE_CATALOG,

          {
            code: 'UNKNOWN' as IdentityRole,

            name: 'Unknown',

            description: 'Unknown role',

            permissions: [],
          },
        ],
      ),
    ).toThrow('Unknown role code');
  });

  it('rejects unknown role permission grants', () => {
    const roles: RoleDefinition[] = ROLE_CATALOG.map((role) =>
      role.code === IDENTITY_ROLE.STUDENT
        ? {
            ...role,

            permissions: ['unknown.permission' as IdentityPermission],
          }
        : role,
    );

    expect(() =>
      validateAuthorizationCatalog(
        PERMISSION_CATALOG,

        roles,
      ),
    ).toThrow('Unknown permission');
  });

  it('rejects duplicate role permission grants', () => {
    const roles: RoleDefinition[] = ROLE_CATALOG.map((role) =>
      role.code === IDENTITY_ROLE.STUDENT
        ? {
            ...role,

            permissions: [
              IDENTITY_PERMISSION.LEARNING_ACCESS,

              IDENTITY_PERMISSION.LEARNING_ACCESS,
            ],
          }
        : role,
    );

    expect(() =>
      validateAuthorizationCatalog(
        PERMISSION_CATALOG,

        roles,
      ),
    ).toThrow('Duplicate permission');
  });

  it('rejects empty permission names', () => {
    const permissions = PERMISSION_CATALOG.map((permission, index) =>
      index === 0
        ? {
            ...permission,

            name: '',
          }
        : permission,
    );

    expect(() => validateAuthorizationCatalog(permissions)).toThrow(
      'Invalid permission definition',
    );
  });

  it('rejects empty role descriptions', () => {
    const roles = ROLE_CATALOG.map((role, index) =>
      index === 0
        ? {
            ...role,

            description: '',
          }
        : role,
    );

    expect(() =>
      validateAuthorizationCatalog(
        PERMISSION_CATALOG,

        roles,
      ),
    ).toThrow('Invalid role definition');
  });
});
