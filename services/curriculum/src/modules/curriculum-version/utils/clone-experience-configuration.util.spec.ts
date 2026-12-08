import { ConflictException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { cloneExperienceConfiguration } from './clone-experience-configuration.util.js';

describe('Interactive experience cloning', () => {
  const objectives = new Map([
    ['objective-a', 'new-objective-a'],
    ['objective-b', 'new-objective-b'],
  ]);

  const experiences = new Map<string, string>();

  it('remaps learning objectives', () => {
    const result = cloneExperienceConfiguration(
      {
        schemaVersion: 1,
        learningObjectiveIds: ['objective-a', 'objective-b'],
      },
      objectives,
      experiences,
    );

    expect(result.learningObjectiveIds).toEqual(['new-objective-a', 'new-objective-b']);
  });

  it('preserves interactive 3D configuration', () => {
    const scene = {
      camera: {
        position: [5, 5, 5],
        orbit: true,
        zoom: true,
      },
      objects: [
        {
          type: 'cube',
          dimensions: [2, 2, 2],
          selectable: true,
          rotatable: true,
        },
      ],
    };

    const result = cloneExperienceConfiguration(
      {
        schemaVersion: 1,
        learningObjectiveIds: ['objective-a'],
        scene,
      },
      objectives,
      experiences,
    );

    expect(result.scene).toEqual(scene);
    expect(result.scene).not.toBe(scene);
  });

  it('preserves physics simulation settings', () => {
    const simulation = {
      gravity: 9.81,
      timeScale: 1,
      controls: {
        pause: true,
        reset: true,
      },
    };

    const result = cloneExperienceConfiguration(
      {
        learningObjectiveIds: ['objective-a'],
        simulation,
      },
      objectives,
      experiences,
    );

    expect(result.simulation).toEqual(simulation);
  });

  it('does not mutate source configuration', () => {
    const source = {
      learningObjectiveIds: ['objective-a'],
    };

    cloneExperienceConfiguration(source, objectives, experiences);

    expect(source.learningObjectiveIds).toEqual(['objective-a']);
  });

  it('rejects missing objective mappings', () => {
    expect(() =>
      cloneExperienceConfiguration(
        {
          learningObjectiveIds: ['unknown'],
        },
        objectives,
        experiences,
      ),
    ).toThrow(ConflictException);
  });

  it('rejects null configuration', () => {
    expect(() => cloneExperienceConfiguration(null, objectives, experiences)).toThrow(
      ConflictException,
    );
  });

  it('rejects array configuration', () => {
    expect(() => cloneExperienceConfiguration([], objectives, experiences)).toThrow(
      ConflictException,
    );
  });

  it('rejects missing objective references', () => {
    expect(() => cloneExperienceConfiguration({}, objectives, experiences)).toThrow(
      ConflictException,
    );
  });

  it('rejects non-string objective references', () => {
    expect(() =>
      cloneExperienceConfiguration(
        {
          learningObjectiveIds: [123],
        },
        objectives,
        experiences,
      ),
    ).toThrow(ConflictException);
  });

  it('supports empty objective references at mapping level', () => {
    const result = cloneExperienceConfiguration(
      {
        learningObjectiveIds: [],
      },
      objectives,
      experiences,
    );

    expect(result.learningObjectiveIds).toEqual([]);
  });
});
