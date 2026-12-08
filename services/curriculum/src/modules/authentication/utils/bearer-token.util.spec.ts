import { describe, expect, it } from 'vitest';

import { extractBearerToken } from './bearer-token.util.js';

describe('extractBearerToken', () => {
  function request(authorization: unknown) {
    return {
      rawHeaders: ['Authorization', String(authorization)],
      headers: { authorization },
    };
  }

  it('extracts a valid compact token', () => {
    expect(extractBearerToken(request('Bearer abc.def.ghi'))).toBe('abc.def.ghi');
  });

  it('accepts a case-insensitive bearer scheme', () => {
    expect(extractBearerToken(request('bearer abc.def.ghi'))).toBe('abc.def.ghi');
  });

  it.each([
    undefined,
    null,
    '',
    'Basic abc.def.ghi',
    'Bearer',
    'Bearer abc',
    'Bearer abc.def',
    'Bearer abc.def.ghi.jkl',
    'Bearer abc.def.ghi ',
    'Bearer abc.def.ghi\n',
    'Bearer\tabc.def.ghi',
    'Bearer abc.def.ghi, Bearer abc.def.ghi',
    ['Bearer abc.def.ghi'],
  ])('rejects invalid authorization: %s', (value) => {
    expect(extractBearerToken(request(value))).toBeNull();
  });

  it('rejects missing raw authorization headers', () => {
    expect(
      extractBearerToken({
        rawHeaders: [],
        headers: {
          authorization: 'Bearer abc.def.ghi',
        },
      }),
    ).toBeNull();
  });

  it('rejects duplicate authorization headers', () => {
    expect(
      extractBearerToken({
        rawHeaders: ['Authorization', 'Bearer abc.def.ghi', 'authorization', 'Bearer xyz.def.ghi'],
        headers: {
          authorization: 'Bearer abc.def.ghi',
        },
      }),
    ).toBeNull();
  });

  it('rejects oversized tokens', () => {
    expect(extractBearerToken(request(`Bearer ${'a'.repeat(8192)}.def.ghi`))).toBeNull();
  });
});
