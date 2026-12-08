import { randomBytes } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { parseLoginTokenBundle, parseTokenBundle } from './token-validation';

function validResponse() {
  return {
    accessToken: 'header.payload.signature',
    tokenType: 'Bearer',
    expiresIn: 300,
    refreshToken: randomBytes(32).toString('base64url'),
    refreshTokenExpiresAt: new Date(Date.now() + 3600000).toISOString(),
    session: {
      absoluteExpiresAt: new Date(Date.now() + 7200000).toISOString(),
    },
  };
}

describe('Token response validation', () => {
  it('accepts a valid refresh response', () => {
    const response = validResponse();

    expect(parseTokenBundle(response)?.refreshToken).toBe(response.refreshToken);
  });

  it('accepts a valid login response', () => {
    expect(parseLoginTokenBundle(validResponse())).not.toBeNull();
  });

  it.each([
    { refreshToken: '' },
    { refreshToken: 'invalid' },
    { refreshToken: null },
    { refreshTokenExpiresAt: 'invalid' },
    { refreshTokenExpiresAt: '2000-01-01T00:00:00Z' },
    { expiresIn: 0 },
    { tokenType: 'Basic' },
  ])('rejects malformed token response %#', (changes) => {
    expect(
      parseTokenBundle({
        ...validResponse(),
        ...changes,
      }),
    ).toBeNull();
  });

  it('rejects missing login session metadata', () => {
    expect(
      parseLoginTokenBundle({
        ...validResponse(),
        session: null,
      }),
    ).toBeNull();
  });

  it('rejects expired absolute session metadata', () => {
    expect(
      parseLoginTokenBundle({
        ...validResponse(),
        session: {
          absoluteExpiresAt: '2000-01-01T00:00:00Z',
        },
      }),
    ).toBeNull();
  });
});
