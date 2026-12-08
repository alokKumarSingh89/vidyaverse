import { randomUUID } from 'node:crypto';

import { BadRequestException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { normalizeCloneInput } from './clone-input.util.js';

describe('Curriculum clone input', () => {
  const validInput = {
    sourceVersionId: randomUUID(),
    actorUserId: randomUUID(),
  };

  it('accepts valid identifiers', () => {
    expect(normalizeCloneInput(validInput)).toMatchObject(validInput);
  });

  it('normalizes identifiers', () => {
    expect(
      normalizeCloneInput({
        sourceVersionId: validInput.sourceVersionId.toUpperCase(),
        actorUserId: validInput.actorUserId.toUpperCase(),
      }),
    ).toMatchObject(validInput);
  });

  it('normalizes optional text', () => {
    expect(
      normalizeCloneInput({
        ...validInput,
        title: '  Interactive Geometry V2  ',
        changeSummary: '  Added 3D experiments  ',
      }),
    ).toMatchObject({
      title: 'Interactive Geometry V2',
      changeSummary: 'Added 3D experiments',
    });
  });

  it.each(['', 'invalid', '123'])('rejects invalid source identifier %s', (sourceVersionId) => {
    expect(() =>
      normalizeCloneInput({
        ...validInput,
        sourceVersionId,
      }),
    ).toThrow(BadRequestException);
  });

  it('rejects invalid actor identifier', () => {
    expect(() =>
      normalizeCloneInput({
        ...validInput,
        actorUserId: 'invalid',
      }),
    ).toThrow(BadRequestException);
  });

  it.each(['', '   ', 'a'.repeat(201), 'Invalid\u0000title'])('rejects invalid title', (title) => {
    expect(() =>
      normalizeCloneInput({
        ...validInput,
        title,
      }),
    ).toThrow(BadRequestException);
  });

  it('rejects excessive change summary', () => {
    expect(() =>
      normalizeCloneInput({
        ...validInput,
        changeSummary: 'a'.repeat(5001),
      }),
    ).toThrow(BadRequestException);
  });
});
