import { BadRequestException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { EmptyPublicationBodyPipe } from './empty-publication-body.pipe.js';

describe('EmptyPublicationBodyPipe', () => {
  const pipe = new EmptyPublicationBodyPipe();

  it('accepts an omitted body', () => {
    expect(pipe.transform(undefined)).toBeUndefined();
  });

  it('accepts an empty object', () => {
    expect(pipe.transform({})).toBeUndefined();
  });

  it.each([
    null,
    [],
    [1],
    '',
    'publish',
    123,
    true,
    false,
    { actorUserId: 'untrusted-user' },
    { status: 'PUBLISHED' },
    { publishedAt: '2026-01-01' },
    { reason: 'Unrecognized field' },
  ])('rejects invalid publication body %j', (value) => {
    expect(() => pipe.transform(value)).toThrow(BadRequestException);
  });
});
