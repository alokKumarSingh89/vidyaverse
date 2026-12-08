import { ConflictException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { cloneExperienceConfiguration } from './clone-experience-configuration.util.js';

describe('Cloned experience accessibility', () => {
  const objectives = new Map([['objective-old', 'objective-new']]);

  const experiences = new Map([['experience-old', 'experience-new']]);

  function configuration() {
    return {
      learningObjectiveIds: ['objective-old'],
      accessibility: {
        keyboardSupported: true,
        touchSupported: true,
        reducedMotionSupported: true,
        descriptionKey: 'geometry.accessibility',
        alternativeExperienceId: 'experience-old',
      },
    };
  }

  it('remaps alternative experience identifiers', () => {
    const result = cloneExperienceConfiguration(configuration(), objectives, experiences);

    expect(result.accessibility).toMatchObject({
      alternativeExperienceId: 'experience-new',
    });
  });

  it('preserves accessibility capabilities', () => {
    const result = cloneExperienceConfiguration(configuration(), objectives, experiences);

    expect(result.accessibility).toMatchObject({
      keyboardSupported: true,
      touchSupported: true,
      reducedMotionSupported: true,
      descriptionKey: 'geometry.accessibility',
    });
  });

  it('does not mutate source configuration', () => {
    const source = configuration();

    cloneExperienceConfiguration(source, objectives, experiences);

    expect(source.accessibility.alternativeExperienceId).toBe('experience-old');
  });

  it('rejects unresolved alternative experiences', () => {
    expect(() => cloneExperienceConfiguration(configuration(), objectives, new Map())).toThrow(
      ConflictException,
    );
  });

  it('supports experiences without alternatives', () => {
    const result = cloneExperienceConfiguration(
      {
        learningObjectiveIds: ['objective-old'],
        accessibility: {
          keyboardSupported: true,
        },
      },
      objectives,
      experiences,
    );

    expect(result.accessibility).toEqual({
      keyboardSupported: true,
    });
  });

  it.each([null, [], 'invalid', 123])(
    'rejects malformed accessibility configuration',
    (accessibility) => {
      expect(() =>
        cloneExperienceConfiguration(
          {
            learningObjectiveIds: ['objective-old'],
            accessibility,
          },
          objectives,
          experiences,
        ),
      ).toThrow(ConflictException);
    },
  );
});
