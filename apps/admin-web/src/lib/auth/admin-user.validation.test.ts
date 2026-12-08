import { describe, expect, it } from 'vitest';

import {
  parseAdminUser,
  parseAdminUserPage,
  parseAdminUserDetails,
  parseAdminUserQuery,
  buildAdminUserQuery,
} from './admin-user.validation';

const user = {
  id: '123e4567-e89b-42d3-a456-426614174000',
  email: 'student@example.com',
  displayName: 'Test Student',
  status: 'ACTIVE',
  emailVerifiedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  roles: [
    {
      code: 'STUDENT',
      name: 'Student',
    },
  ],
};

const page = {
  items: [user],
  pagination: {
    limit: 20,
    offset: 0,
    total: 1,
    hasMore: false,
  },
};

const details = {
  ...user,
  hasCredential: true,
  sessions: {
    total: 2,
    active: 1,
    revoked: 1,
    expired: 0,
  },
  devices: {
    total: 1,
    active: 1,
    revoked: 0,
  },
};

describe('admin user response validation', () => {
  it('accepts a valid user', () => {
    expect(parseAdminUser(user)).toEqual(user);
  });

  it('accepts a user without an email', () => {
    expect(parseAdminUser({ ...user, email: null })).not.toBeNull();
  });

  it('rejects invalid identifiers', () => {
    expect(parseAdminUser({ ...user, id: 'invalid' })).toBeNull();
  });

  it('rejects unknown statuses', () => {
    expect(parseAdminUser({ ...user, status: 'UNKNOWN' })).toBeNull();
  });

  it('rejects unknown roles', () => {
    expect(
      parseAdminUser({
        ...user,
        roles: [{ code: 'ROOT', name: 'Root' }],
      }),
    ).toBeNull();
  });

  it('rejects duplicate roles', () => {
    expect(
      parseAdminUser({
        ...user,
        roles: [...user.roles, ...user.roles],
      }),
    ).toBeNull();
  });

  it('rejects invalid dates', () => {
    expect(
      parseAdminUser({
        ...user,
        createdAt: 'invalid',
      }),
    ).toBeNull();
  });

  it('does not expose unexpected response properties', () => {
    const result = parseAdminUser({
      ...user,
      passwordHash: 'unexpected-sensitive-value',
    });

    expect(result).not.toHaveProperty('passwordHash');
  });

  it('accepts a valid user page', () => {
    expect(parseAdminUserPage(page)).toEqual(page);
  });

  it('rejects negative pagination', () => {
    expect(
      parseAdminUserPage({
        ...page,
        pagination: {
          ...page.pagination,
          offset: -1,
        },
      }),
    ).toBeNull();
  });

  it('rejects oversized pages', () => {
    expect(
      parseAdminUserPage({
        ...page,
        pagination: {
          ...page.pagination,
          limit: 101,
        },
      }),
    ).toBeNull();
  });

  it('rejects inconsistent pagination', () => {
    expect(
      parseAdminUserPage({
        ...page,
        pagination: {
          ...page.pagination,
          hasMore: true,
        },
      }),
    ).toBeNull();
  });

  it('rejects duplicate user identifiers', () => {
    expect(
      parseAdminUserPage({
        items: [user, user],
        pagination: {
          ...page.pagination,
          total: 2,
        },
      }),
    ).toBeNull();
  });

  it('accepts valid user details', () => {
    expect(parseAdminUserDetails(details)).toEqual(details);
  });

  it('rejects invalid session counters', () => {
    expect(
      parseAdminUserDetails({
        ...details,
        sessions: {
          ...details.sessions,
          active: -1,
        },
      }),
    ).toBeNull();
  });

  it('rejects missing credential state', () => {
    expect(
      parseAdminUserDetails({
        ...details,
        hasCredential: undefined,
      }),
    ).toBeNull();
  });
});

describe('admin user query validation', () => {
  it('uses default pagination', () => {
    expect(parseAdminUserQuery({})).toEqual({
      search: undefined,
      status: undefined,
      role: undefined,
      limit: 20,
      offset: 0,
    });
  });

  it('normalizes valid filters', () => {
    expect(
      parseAdminUserQuery({
        search: '  Student  ',
        status: 'ACTIVE',
        role: 'STUDENT',
        offset: '20',
      }),
    ).toEqual({
      search: 'Student',
      status: 'ACTIVE',
      role: 'STUDENT',
      limit: 20,
      offset: 20,
    });
  });

  it('ignores repeated query values', () => {
    expect(
      parseAdminUserQuery({
        search: ['first', 'second'],
        offset: ['20', '40'],
      }),
    ).toMatchObject({
      search: undefined,
      offset: 0,
    });
  });

  it.each(['-1', '1.5', '10001', 'invalid'])('rejects invalid offset %s', (offset) => {
    expect(parseAdminUserQuery({ offset }).offset).toBe(0);
  });

  it('ignores invalid filters', () => {
    expect(
      parseAdminUserQuery({
        search: 'a',
        status: 'UNKNOWN',
        role: 'ROOT',
      }),
    ).toMatchObject({
      search: undefined,
      status: undefined,
      role: undefined,
    });
  });

  it('rejects control characters in search', () => {
    expect(
      parseAdminUserQuery({
        search: 'test\u0000user',
      }).search,
    ).toBeUndefined();
  });

  it('safely encodes search parameters', () => {
    const result = buildAdminUserQuery({
      search: 'name&role=SUPER_ADMIN',
      role: 'STUDENT',
      limit: 20,
      offset: 0,
    });

    const params = new URLSearchParams(result);

    expect(params.get('search')).toBe('name&role=SUPER_ADMIN');
    expect(params.get('role')).toBe('STUDENT');
    expect(params.getAll('role')).toHaveLength(1);
  });
});
