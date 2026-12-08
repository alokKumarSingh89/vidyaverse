import { describe, expect, it } from 'vitest';

import { parseAccessSession, parseLoginInput, parsePrincipal } from './validation';

const userId = '10000000-0000-4000-8000-000000000001';
const sessionId = '20000000-0000-4000-8000-000000000001';

describe('parseLoginInput', () => {
  it('normalizes email without changing password', () => {
    expect(
      parseLoginInput({
        email: ' Admin@Example.com ',
        password: ' password ',
      }),
    ).toEqual({
      email: 'admin@example.com',
      password: ' password ',
    });
  });

  it.each([
    null,
    [],
    {},
    { email: 'invalid', password: 'password' },
    { email: 'admin@example.com', password: '' },
    { email: 'admin@example.com', password: 123 },
    {
      email: 'admin@example.com',
      password: 'password',
      role: 'SUPER_ADMIN',
    },
    {
      email: 'admin@example.com',
      password: 'x'.repeat(1025),
    },
  ])('rejects invalid login input %#', (input) => {
    expect(parseLoginInput(input)).toBeNull();
  });
});

describe('parseAccessSession', () => {
  const valid = {
    accessToken: 'header.payload.signature',
    tokenType: 'Bearer',
    expiresIn: 300,
  };

  it('accepts a valid access session', () => {
    expect(parseAccessSession(valid)).toEqual({
      accessToken: valid.accessToken,
      expiresIn: 300,
    });
  });

  it('does not expose refresh tokens', () => {
    expect(
      parseAccessSession({
        ...valid,
        refreshToken: 'test-refresh-token',
      }),
    ).not.toHaveProperty('refreshToken');
  });

  it.each([
    { accessToken: 'invalid' },
    { accessToken: 'a'.repeat(3801) },
    { expiresIn: 0 },
    { expiresIn: -1 },
    { expiresIn: 3601 },
    { expiresIn: 1.5 },
    { tokenType: 'Basic' },
  ])('rejects malformed access session %#', (changes) => {
    expect(parseAccessSession({ ...valid, ...changes })).toBeNull();
  });
});

describe('parsePrincipal', () => {
  const valid = {
    userId,
    sessionId,
    permissions: ['curriculum.read'],
  };

  it('accepts valid authentication context', () => {
    expect(parsePrincipal(valid)).toEqual(valid);
  });

  it('deduplicates and sorts permissions', () => {
    expect(
      parsePrincipal({
        ...valid,
        permissions: ['curriculum.update', 'curriculum.read', 'curriculum.read'],
      })?.permissions,
    ).toEqual(['curriculum.read', 'curriculum.update']);
  });

  it.each([
    { userId: 'invalid' },
    { sessionId: null },
    { permissions: null },
    { permissions: ['*'] },
    { permissions: [''] },
    { permissions: [123] },
    { permissions: ['x'.repeat(129)] },
    { permissions: Array(513).fill('curriculum.read') },
  ])('rejects invalid context %#', (changes) => {
    expect(parsePrincipal({ ...valid, ...changes })).toBeNull();
  });
});
