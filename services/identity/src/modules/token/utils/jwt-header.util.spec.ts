import { describe, expect, it } from 'vitest';

import { InvalidAccessTokenError } from '../errors/invalid-access-token.error.js';

import { decodeAccessTokenHeader } from './jwt-header.util.js';

describe('decodeAccessTokenHeader', () => {
  function createToken(header: string): string {
    const encodedHeader = Buffer.from(header, 'utf8').toString('base64url');

    return `${encodedHeader}.payload.signature`;
  }

  it('decodes a valid JWT header', () => {
    const header = {
      alg: 'RS256',
      typ: 'JWT',
      kid: 'test-key-id',
    };

    const token = createToken(JSON.stringify(header));

    expect(decodeAccessTokenHeader(token)).toEqual(header);
  });

  it.each([
    '',
    'invalid-token',
    'header.payload.signature',
    'a.b.c',
    'a.b',
    'a.b.c.d',
    '.payload.signature',
  ])('normalizes malformed token errors: %s', (token) => {
    expect(() => decodeAccessTokenHeader(token)).toThrow(
      InvalidAccessTokenError,
    );
  });

  it.each(['invalid-json', '{"alg":', 'null', '[]', '"RS256"', '123', 'true'])(
    'rejects invalid header JSON: %s',
    (header) => {
      const token = createToken(header);

      expect(() => decodeAccessTokenHeader(token)).toThrow(
        InvalidAccessTokenError,
      );
    },
  );

  it('normalizes parsing failures', () => {
    expect(() => decodeAccessTokenHeader('header.payload.signature')).toThrow(
      InvalidAccessTokenError,
    );
  });
});
