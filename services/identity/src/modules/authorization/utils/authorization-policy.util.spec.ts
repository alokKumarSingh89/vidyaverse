import { describe, expect, it } from 'vitest';

import { AUTHORIZATION_MATCH_MODE } from '../constants/authorization.constants.js';

import { IDENTITY_ROLE } from '../constants/role.constants.js';

import { IDENTITY_PERMISSION } from '../constants/permission.constants.js';

import type {
  AuthorizationSnapshot,
  AuthorizationRequirement,
} from '../types/authorization.types.js';

import {
  matchesRequirement,
  satisfiesAuthorizationPolicy,
} from './authorization-policy.util.js';

describe('matchesRequirement', () => {
  const granted = [IDENTITY_ROLE.ADMIN, IDENTITY_ROLE.SUPPORT_AGENT];

  it('matches a single granted role', () => {
    expect(
      matchesRequirement(granted, {
        mode: AUTHORIZATION_MATCH_MODE.ALL,

        values: [IDENTITY_ROLE.ADMIN],
      }),
    ).toBe(true);
  });

  it('rejects a missing role', () => {
    expect(
      matchesRequirement(granted, {
        mode: AUTHORIZATION_MATCH_MODE.ALL,

        values: [IDENTITY_ROLE.STUDENT],
      }),
    ).toBe(false);
  });

  it('matches all required roles', () => {
    expect(
      matchesRequirement(granted, {
        mode: AUTHORIZATION_MATCH_MODE.ALL,

        values: [IDENTITY_ROLE.ADMIN, IDENTITY_ROLE.SUPPORT_AGENT],
      }),
    ).toBe(true);
  });

  it('rejects when one required role is missing', () => {
    expect(
      matchesRequirement(granted, {
        mode: AUTHORIZATION_MATCH_MODE.ALL,

        values: [IDENTITY_ROLE.ADMIN, IDENTITY_ROLE.SUPER_ADMIN],
      }),
    ).toBe(false);
  });

  it('matches at least one required role', () => {
    expect(
      matchesRequirement(granted, {
        mode: AUTHORIZATION_MATCH_MODE.ANY,

        values: [IDENTITY_ROLE.ADMIN, IDENTITY_ROLE.SUPER_ADMIN],
      }),
    ).toBe(true);
  });

  it('rejects when no required roles match', () => {
    expect(
      matchesRequirement(granted, {
        mode: AUTHORIZATION_MATCH_MODE.ANY,

        values: [IDENTITY_ROLE.STUDENT, IDENTITY_ROLE.PARENT],
      }),
    ).toBe(false);
  });

  it('rejects empty ALL requirements', () => {
    expect(
      matchesRequirement(granted, {
        mode: AUTHORIZATION_MATCH_MODE.ALL,

        values: [],
      }),
    ).toBe(false);
  });

  it('rejects empty ANY requirements', () => {
    expect(
      matchesRequirement(granted, {
        mode: AUTHORIZATION_MATCH_MODE.ANY,

        values: [],
      }),
    ).toBe(false);
  });

  it('rejects empty granted roles', () => {
    expect(
      matchesRequirement([], {
        mode: AUTHORIZATION_MATCH_MODE.ANY,

        values: [IDENTITY_ROLE.ADMIN],
      }),
    ).toBe(false);
  });

  it('handles duplicate requirements', () => {
    expect(
      matchesRequirement(granted, {
        mode: AUTHORIZATION_MATCH_MODE.ALL,

        values: [IDENTITY_ROLE.ADMIN, IDENTITY_ROLE.ADMIN],
      }),
    ).toBe(true);
  });

  it('uses case-sensitive matching', () => {
    expect(
      matchesRequirement(granted, {
        mode: AUTHORIZATION_MATCH_MODE.ALL,

        values: ['admin'],
      }),
    ).toBe(false);
  });

  it('does not grant implicit wildcard access', () => {
    expect(
      matchesRequirement(['*'], {
        mode: AUTHORIZATION_MATCH_MODE.ALL,

        values: [IDENTITY_ROLE.ADMIN],
      }),
    ).toBe(false);
  });

  it('rejects invalid matching modes', () => {
    const requirement = {
      mode: 'INVALID',

      values: [IDENTITY_ROLE.ADMIN],
    } as unknown as AuthorizationRequirement;

    expect(matchesRequirement(granted, requirement)).toBe(false);
  });

  it('rejects blank requirements', () => {
    expect(
      matchesRequirement(granted, {
        mode: AUTHORIZATION_MATCH_MODE.ANY,

        values: [IDENTITY_ROLE.ADMIN, ''],
      }),
    ).toBe(false);
  });
});

describe('satisfiesAuthorizationPolicy', () => {
  const snapshot: AuthorizationSnapshot = {
    userId: 'user-001',

    roles: [IDENTITY_ROLE.ADMIN],

    permissions: [
      IDENTITY_PERMISSION.USER_READ,
      IDENTITY_PERMISSION.SESSION_READ,
    ],
  };

  it('accepts a policy without additional requirements', () => {
    expect(satisfiesAuthorizationPolicy(snapshot, {})).toBe(true);
  });

  it('accepts a matching role policy', () => {
    expect(
      satisfiesAuthorizationPolicy(snapshot, {
        roles: {
          mode: AUTHORIZATION_MATCH_MODE.ALL,

          values: [IDENTITY_ROLE.ADMIN],
        },
      }),
    ).toBe(true);
  });

  it('accepts a matching permission policy', () => {
    expect(
      satisfiesAuthorizationPolicy(snapshot, {
        permissions: {
          mode: AUTHORIZATION_MATCH_MODE.ALL,

          values: [
            IDENTITY_PERMISSION.USER_READ,
            IDENTITY_PERMISSION.SESSION_READ,
          ],
        },
      }),
    ).toBe(true);
  });

  it('requires both role and permission policies to match', () => {
    expect(
      satisfiesAuthorizationPolicy(snapshot, {
        roles: {
          mode: AUTHORIZATION_MATCH_MODE.ALL,

          values: [IDENTITY_ROLE.ADMIN],
        },

        permissions: {
          mode: AUTHORIZATION_MATCH_MODE.ALL,

          values: [IDENTITY_PERMISSION.USER_READ],
        },
      }),
    ).toBe(true);
  });

  it('rejects matching roles with missing permissions', () => {
    expect(
      satisfiesAuthorizationPolicy(snapshot, {
        roles: {
          mode: AUTHORIZATION_MATCH_MODE.ALL,

          values: [IDENTITY_ROLE.ADMIN],
        },

        permissions: {
          mode: AUTHORIZATION_MATCH_MODE.ALL,

          values: [IDENTITY_PERMISSION.ROLE_ASSIGN],
        },
      }),
    ).toBe(false);
  });

  it('rejects matching permissions with missing roles', () => {
    expect(
      satisfiesAuthorizationPolicy(snapshot, {
        roles: {
          mode: AUTHORIZATION_MATCH_MODE.ALL,

          values: [IDENTITY_ROLE.SUPER_ADMIN],
        },

        permissions: {
          mode: AUTHORIZATION_MATCH_MODE.ALL,

          values: [IDENTITY_PERMISSION.USER_READ],
        },
      }),
    ).toBe(false);
  });

  it('does not grant implicit permissions to super administrators', () => {
    expect(
      satisfiesAuthorizationPolicy(
        {
          ...snapshot,

          roles: [IDENTITY_ROLE.SUPER_ADMIN],

          permissions: [],
        },

        {
          permissions: {
            mode: AUTHORIZATION_MATCH_MODE.ALL,

            values: [IDENTITY_PERMISSION.ROLE_ASSIGN],
          },
        },
      ),
    ).toBe(false);
  });
});
