import { BadRequestException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { normalizeAccountLifecycleReason } from './account-lifecycle-reason.util.js';

describe('Account lifecycle reason', () => {
  it('accepts a valid reason', () => {
    expect(
      normalizeAccountLifecycleReason('Violation of account usage policy'),
    ).toBe('Violation of account usage policy');
  });

  it('trims surrounding whitespace', () => {
    expect(
      normalizeAccountLifecycleReason('  Account security investigation  '),
    ).toBe('Account security investigation');
  });

  it('normalizes Unicode', () => {
    expect(
      normalizeAccountLifecycleReason('Cafe\u0301 account investigation'),
    ).toBe('Café account investigation');
  });

  it.each([10, 500])('accepts boundary length %s', (length) => {
    expect(normalizeAccountLifecycleReason('a'.repeat(length))).toHaveLength(
      length,
    );
  });

  it.each([
    undefined,
    null,
    123,
    {},
    [],
    '',
    '   ',
    'a'.repeat(9),
    'a'.repeat(501),
    'Invalid\naccount reason',
    'Invalid\u0000account reason',
    'Invalid\uD800account reason',
  ])('rejects invalid reason %j', (reason) => {
    expect(() => normalizeAccountLifecycleReason(reason)).toThrow(
      BadRequestException,
    );
  });
});
