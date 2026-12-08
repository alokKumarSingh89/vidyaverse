import { describe, expect, it } from 'vitest';

import { isUserId, parseUserQuery, userQueryString, userPageHref } from './admin-user-query';

describe('admin user query', () => {
  it('uses safe defaults', () => {
    expect(parseUserQuery({})).toEqual({
      limit: 20,
      offset: 0,
    });
  });

  it('normalizes search', () => {
    expect(parseUserQuery({ search: '  admin  ' }).search).toBe('admin');
  });

  it.each(['', 'a', 'a'.repeat(101), 'admin\u0000'])('rejects invalid search: %s', (search) => {
    expect(parseUserQuery({ search }).search).toBeUndefined();
  });

  it('accepts valid status and role', () => {
    expect(
      parseUserQuery({
        status: 'ACTIVE',
        role: 'SUPER_ADMIN',
      }),
    ).toEqual({
      status: 'ACTIVE',
      role: 'SUPER_ADMIN',
      limit: 20,
      offset: 0,
    });
  });

  it('rejects unknown status and role', () => {
    expect(
      parseUserQuery({
        status: 'UNKNOWN',
        role: 'ROOT',
      }),
    ).toEqual({
      limit: 20,
      offset: 0,
    });
  });

  it.each(['-1', '10001', 'Infinity', '1.5', '1e3', '999999999999999999999'])(
    'rejects invalid offset: %s',
    (offset) => {
      expect(parseUserQuery({ offset }).offset).toBe(0);
    },
  );

  it('accepts the maximum supported offset', () => {
    expect(parseUserQuery({ offset: '10000' }).offset).toBe(10000);
  });

  it('rejects repeated parameters', () => {
    expect(
      parseUserQuery({
        search: ['admin', 'student'],
        offset: ['20', '40'],
      }),
    ).toEqual({
      limit: 20,
      offset: 0,
    });
  });

  it('encodes query parameters', () => {
    const result = new URLSearchParams(
      userQueryString({
        search: 'a&b@example.com',
        limit: 20,
        offset: 0,
      }),
    );

    expect(result.get('search')).toBe('a&b@example.com');
    expect(result.get('offset')).toBe('0');
  });

  it('preserves filters during pagination', () => {
    expect(
      userPageHref(
        {
          status: 'ACTIVE',
          role: 'STUDENT',
          limit: 20,
          offset: 0,
        },
        20,
      ),
    ).toBe('/users?limit=20&offset=20&status=ACTIVE&role=STUDENT');
  });

  it('validates UUID identifiers', () => {
    expect(isUserId('b24cb3a1-8751-4f4a-8f62-83e17e1c21a1')).toBe(true);

    expect(isUserId('../admin')).toBe(false);
  });
});
