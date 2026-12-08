import { describe, expect, it } from 'vitest';

import { RoleCode, UserStatus } from '../../../generated/prisma/enums.js';

import type { AdminUserDetailsRecord } from '../constants/admin-user-selection.constants.js';

import {
  mapAdminUserDetails,
  mapAdminUserSummary,
} from './admin-user.mapper.js';

describe('Admin user mapper', () => {
  const now = new Date('2026-01-01T00:00:00.000Z');

  const record: AdminUserDetailsRecord = {
    id: '11111111-1111-4111-8111-111111111111',

    email: 'learner@example.test',

    displayName: 'Test Learner',

    status: UserStatus.ACTIVE,

    emailVerifiedAt: now,

    createdAt: now,

    updatedAt: now,

    roles: [
      {
        role: {
          code: RoleCode.STUDENT,

          name: 'Student',
        },
      },
      {
        role: {
          code: RoleCode.PARENT,

          name: 'Parent',
        },
      },
    ],

    credential: {
      id: '22222222-2222-4222-8222-222222222222',
    },
  };

  it('maps only approved summary fields', () => {
    const result = mapAdminUserSummary(record);

    expect(result).toEqual({
      id: record.id,

      email: record.email,

      displayName: record.displayName,

      status: record.status,

      emailVerifiedAt: now,

      createdAt: now,

      updatedAt: now,

      roles: [
        {
          code: RoleCode.PARENT,

          name: 'Parent',
        },
        {
          code: RoleCode.STUDENT,

          name: 'Student',
        },
      ],
    });
  });

  it('sorts roles deterministically', () => {
    expect(mapAdminUserSummary(record).roles.map((role) => role.code)).toEqual([
      RoleCode.PARENT,
      RoleCode.STUDENT,
    ]);
  });

  it('supports users without roles', () => {
    expect(
      mapAdminUserSummary({
        ...record,

        roles: [],
      }).roles,
    ).toEqual([]);
  });

  it('supports nullable email fields', () => {
    const result = mapAdminUserSummary({
      ...record,

      email: null,

      emailVerifiedAt: null,
    });

    expect(result.email).toBeNull();

    expect(result.emailVerifiedAt).toBeNull();
  });

  it('returns credential existence', () => {
    expect(mapAdminUserDetails(record).hasCredential).toBe(true);
  });

  it('supports missing credentials', () => {
    expect(
      mapAdminUserDetails({
        ...record,

        credential: null,
      }).hasCredential,
    ).toBe(false);
  });

  it('never exposes credential identifiers', () => {
    const result = mapAdminUserDetails(record);

    expect(result).not.toHaveProperty('credential');

    expect(JSON.stringify(result)).not.toContain(record.credential!.id);
  });

  it('does not expose unexpected sensitive fields', () => {
    const unsafeRecord = {
      ...record,

      passwordHash: 'sensitive-hash',

      refreshToken: 'sensitive-token',

      credential: {
        ...record.credential!,

        passwordHash: 'sensitive-hash',
      },
    };

    const result = mapAdminUserDetails(unsafeRecord);

    expect(JSON.stringify(result)).not.toContain('sensitive-hash');

    expect(JSON.stringify(result)).not.toContain('sensitive-token');
  });
});
