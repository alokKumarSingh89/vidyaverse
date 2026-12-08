import { describe, expect, it } from 'vitest';

import { parseAdminUser, parseAdminUserPage, parseAdminUserDetails } from './admin-user-validation';

const user = {
  id: 'b24cb3a1-8751-4f4a-8f62-83e17e1c21a1',
  email: 'student@example.com',
  displayName: 'Demo Student',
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

  it('accepts nullable email fields', () => {
    expect(
      parseAdminUser({
        ...user,
        email: null,
        emailVerifiedAt: null,
      }).email,
    ).toBeNull();
  });

  it('rejects invalid identifiers', () => {
    expect(() => parseAdminUser({ ...user, id: '../admin' })).toThrow();
  });

  it('rejects unknown status', () => {
    expect(() => parseAdminUser({ ...user, status: 'UNKNOWN' })).toThrow();
  });

  it('rejects unknown roles', () => {
    expect(() =>
      parseAdminUser({
        ...user,
        roles: [{ code: 'ROOT', name: 'Root' }],
      }),
    ).toThrow();
  });

  it('rejects invalid dates', () => {
    expect(() => parseAdminUser({ ...user, createdAt: 'invalid' })).toThrow();
  });

  it('does not expose unexpected response properties', () => {
    const result = parseAdminUser({
      ...user,
      passwordHash: 'sensitive',
      refreshToken: 'sensitive',
    });

    expect(result).not.toHaveProperty('passwordHash');
    expect(result).not.toHaveProperty('refreshToken');
  });

  it('accepts valid pagination', () => {
    expect(parseAdminUserPage(page)).toEqual(page);
  });

  it('accepts empty pages', () => {
    expect(
      parseAdminUserPage({
        items: [],
        pagination: {
          ...page.pagination,
          total: 0,
        },
      }).items,
    ).toEqual([]);
  });

  it('rejects malformed pagination', () => {
    expect(() =>
      parseAdminUserPage({
        ...page,
        pagination: {
          ...page.pagination,
          total: -1,
        },
      }),
    ).toThrow();
  });

  it('rejects oversized pages', () => {
    expect(() =>
      parseAdminUserPage({
        ...page,
        items: Array.from({ length: 21 }, () => user),
      }),
    ).toThrow();
  });

  it('accepts user activity details', () => {
    expect(parseAdminUserDetails(details)).toEqual(details);
  });

  it('rejects negative session counts', () => {
    expect(() =>
      parseAdminUserDetails({
        ...details,
        sessions: {
          ...details.sessions,
          active: -1,
        },
      }),
    ).toThrow();
  });

  it('rejects malformed credential status', () => {
    expect(() =>
      parseAdminUserDetails({
        ...details,
        hasCredential: 'true',
      }),
    ).toThrow();
  });
});
