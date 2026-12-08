import { ConflictException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { assertValidAccessibilityReferences } from './publication-accessibility.util.js';

describe('Publication accessibility references', () => {
  it('accepts experiences without alternatives', () => {
    expect(() => assertValidAccessibilityReferences([{ id: 'a' }, { id: 'b' }])).not.toThrow();
  });

  it('accepts valid alternative references', () => {
    expect(() =>
      assertValidAccessibilityReferences([
        {
          id: 'a',
          alternativeExperienceId: 'b',
        },
        { id: 'b' },
      ]),
    ).not.toThrow();
  });

  it('rejects missing alternative references', () => {
    expect(() =>
      assertValidAccessibilityReferences([
        {
          id: 'a',
          alternativeExperienceId: 'missing',
        },
      ]),
    ).toThrow(ConflictException);
  });

  it('rejects self references', () => {
    expect(() =>
      assertValidAccessibilityReferences([
        {
          id: 'a',
          alternativeExperienceId: 'a',
        },
      ]),
    ).toThrow(ConflictException);
  });

  it('rejects circular alternatives', () => {
    expect(() =>
      assertValidAccessibilityReferences([
        {
          id: 'a',
          alternativeExperienceId: 'b',
        },
        {
          id: 'b',
          alternativeExperienceId: 'a',
        },
      ]),
    ).toThrow();
  });

  it('rejects indirect circular alternatives', () => {
    expect(() =>
      assertValidAccessibilityReferences([
        {
          id: 'a',
          alternativeExperienceId: 'b',
        },
        {
          id: 'b',
          alternativeExperienceId: 'c',
        },
        {
          id: 'c',
          alternativeExperienceId: 'a',
        },
      ]),
    ).toThrow();
  });

  it('supports alternative experience chains', () => {
    expect(() =>
      assertValidAccessibilityReferences([
        {
          id: 'a',
          alternativeExperienceId: 'b',
        },
        {
          id: 'b',
          alternativeExperienceId: 'c',
        },
        { id: 'c' },
      ]),
    ).not.toThrow();
  });
});
