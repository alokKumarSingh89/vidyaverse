import { BadRequestException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import {
  decodeSecurityAuditCursor,
  encodeSecurityAuditCursor,
} from './security-audit-cursor.util.js';

describe('Security audit cursor', () => {
  const cursor = {
    id: '11111111-1111-4111-8111-111111111111',

    createdAt: new Date('2026-12-07T10:00:00.000Z'),
  };

  function encode(value: unknown): string {
    return Buffer.from(JSON.stringify(value)).toString('base64url');
  }

  it('encodes and decodes a cursor', () => {
    expect(
      decodeSecurityAuditCursor(encodeSecurityAuditCursor(cursor)),
    ).toEqual(cursor);
  });

  it('uses URL-safe characters', () => {
    expect(encodeSecurityAuditCursor(cursor)).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it.each(['', 'invalid', '!!!', 'a'.repeat(257), 'eyJ9='])(
    'rejects malformed cursor %s',
    (value) => {
      expect(() => decodeSecurityAuditCursor(value)).toThrow(
        BadRequestException,
      );
    },
  );

  it.each(
    [
      null,
      [],
      {},
      {
        v: 2,
        id: cursor.id,
        createdAt: cursor.createdAt.toISOString(),
      },
      {
        v: 1,
        id: 'invalid',
        createdAt: cursor.createdAt.toISOString(),
      },
      {
        v: 1,
        id: cursor.id,
        createdAt: 'invalid',
      },
      {
        v: 1,
        id: cursor.id,
        createdAt: '2026-12-07',
      },
      {
        v: 1,
        id: cursor.id,
        createdAt: cursor.createdAt.toISOString(),
        unexpected: true,
      },
    ].map((payload) => ({ payload })),
  )('rejects invalid cursor payload $payload', ({ payload }) => {
    expect(() => decodeSecurityAuditCursor(encode(payload))).toThrow(
      BadRequestException,
    );
  });
});
