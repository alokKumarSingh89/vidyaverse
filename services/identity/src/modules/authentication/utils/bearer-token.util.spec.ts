import { describe, expect, it } from 'vitest';

import { TOKEN_POLICY } from '../../token/constants/token.constants.js';

import { extractBearerToken } from './bearer-token.util.js';

describe('extractBearerToken', () => {
  const token = 'header.payload.signature';

  it.each(['Bearer', 'bearer', 'BEARER', 'bEaReR'])(
    'accepts case-insensitive scheme %s',
    (scheme) => {
      expect(extractBearerToken(`${scheme} ${token}`)).toBe(token);
    },
  );

  it('accepts multiple spaces after the scheme', () => {
    expect(extractBearerToken(`Bearer   ${token}`)).toBe(token);
  });

  it.each([
    undefined,
    null,
    123,
    {},
    ['Bearer header.payload.signature'],
    '',
    'Bearer',
    'Bearer ',
    'Basic credentials',
    'Bearer invalid-token',
    'Bearer one.two',
    'Bearer one.two.three.four',
    'Bearer one..three',
    'Bearer one.two.three extra',
    'Bearer one.two.three, Bearer one.two.three',
    'Bearer\tone.two.three',
    'Bearer one.two.three\n',
    ' Bearer one.two.three',
  ])('rejects malformed authorization value %#', (authorization) => {
    expect(extractBearerToken(authorization)).toBeNull();
  });

  it('rejects oversized tokens', () => {
    const oversizedToken = `${'a'.repeat(TOKEN_POLICY.maximumTokenLength)}.b.c`;

    expect(extractBearerToken(`Bearer ${oversizedToken}`)).toBeNull();
  });
});
