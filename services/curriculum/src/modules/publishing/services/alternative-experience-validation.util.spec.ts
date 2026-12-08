import { ConflictException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { validateAlternativeExperienceReferences } from './alternative-experience-validation.util.js';

function experience(id: string, alternativeId?: string) {
  return {
    id,
    configuration: {
      accessibility: alternativeId
        ? {
            alternativeExperienceId: alternativeId,
          }
        : {},
    },
  };
}

describe('Alternative experience references', () => {
  it('accepts experiences without alternatives', () => {
    expect(() =>
      validateAlternativeExperienceReferences([experience('a'), experience('b')]),
    ).not.toThrow();
  });

  it('accepts valid alternative references', () => {
    expect(() =>
      validateAlternativeExperienceReferences([experience('a', 'b'), experience('b')]),
    ).not.toThrow();
  });

  it('accepts acyclic alternative chains', () => {
    expect(() =>
      validateAlternativeExperienceReferences([
        experience('a', 'b'),
        experience('b', 'c'),
        experience('c'),
      ]),
    ).not.toThrow();
  });

  it('rejects unknown alternative experiences', () => {
    expect(() => validateAlternativeExperienceReferences([experience('a', 'missing')])).toThrow(
      ConflictException,
    );
  });

  it('rejects self references', () => {
    expect(() => validateAlternativeExperienceReferences([experience('a', 'a')])).toThrow(
      ConflictException,
    );
  });

  it('rejects two-experience cycles', () => {
    expect(() =>
      validateAlternativeExperienceReferences([experience('a', 'b'), experience('b', 'a')]),
    ).toThrow(ConflictException);
  });

  it('rejects longer cycles', () => {
    expect(() =>
      validateAlternativeExperienceReferences([
        experience('a', 'b'),
        experience('b', 'c'),
        experience('c', 'a'),
      ]),
    ).toThrow(ConflictException);
  });

  it('rejects malformed configuration', () => {
    expect(() =>
      validateAlternativeExperienceReferences([
        {
          id: 'a',
          configuration: null,
        },
      ]),
    ).toThrow(ConflictException);
  });
});
