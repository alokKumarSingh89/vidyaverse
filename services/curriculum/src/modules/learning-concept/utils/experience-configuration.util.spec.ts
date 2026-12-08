import { randomUUID } from 'node:crypto';

import { BadRequestException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { createCubeExperienceConfiguration } from '../../../../prisma/seed/experiences/cube.experience.js';

import { LEARNING_RENDERER } from '../constants/learning-experience.constants.js';

import { validateExperienceConfiguration } from './experience-configuration.util.js';

describe('Interactive experience configuration', () => {
  function configuration() {
    return createCubeExperienceConfiguration([randomUUID()]);
  }

  function validate(input: unknown) {
    return validateExperienceConfiguration(input, LEARNING_RENDERER.THREE_JS);
  }

  it('accepts the cube configuration', () => {
    const input = configuration();

    expect(validate(input)).toEqual(input);
  });

  it('returns an independent configuration object', () => {
    const input = configuration();

    expect(validate(input)).not.toBe(input);
  });

  it.each([null, undefined, [], '', 123])('rejects invalid input %j', (input) => {
    expect(() => validate(input)).toThrow(BadRequestException);
  });

  it('rejects unsupported schema versions', () => {
    expect(() =>
      validate({
        ...configuration(),
        schemaVersion: 2,
      }),
    ).toThrow(BadRequestException);
  });

  it('rejects executable code fields', () => {
    expect(() =>
      validate({
        ...configuration(),
        script: 'alert(1)',
      }),
    ).toThrow(BadRequestException);
  });

  it('rejects unknown interaction capabilities', () => {
    expect(() =>
      validate({
        ...configuration(),
        capabilities: ['UNKNOWN'],
      }),
    ).toThrow(BadRequestException);
  });

  it('rejects duplicate capabilities', () => {
    expect(() =>
      validate({
        ...configuration(),
        capabilities: ['ORBIT', 'ORBIT'],
      }),
    ).toThrow(BadRequestException);
  });

  it('requires a camera for 3D experiences', () => {
    const input = configuration();

    expect(() =>
      validate({
        ...input,
        camera: undefined,
      }),
    ).toThrow(BadRequestException);
  });

  it('rejects invalid camera distances', () => {
    const input = configuration();

    expect(() =>
      validate({
        ...input,
        camera: {
          ...input.camera,
          minDistance: 20,
          maxDistance: 10,
        },
      }),
    ).toThrow(BadRequestException);
  });

  it('rejects coincident camera position and target', () => {
    const input = configuration();

    expect(() =>
      validate({
        ...input,
        camera: {
          ...input.camera,
          position: input.camera.target,
        },
      }),
    ).toThrow(BadRequestException);
  });

  it('rejects negative object scale', () => {
    const input = configuration();

    expect(() =>
      validate({
        ...input,
        objects: [
          {
            ...input.objects[0],
            scale: {
              x: -1,
              y: 1,
              z: 1,
            },
          },
        ],
      }),
    ).toThrow(BadRequestException);
  });

  it('rejects duplicate object identifiers', () => {
    const input = configuration();

    expect(() =>
      validate({
        ...input,
        objects: [input.objects[0], input.objects[0]],
      }),
    ).toThrow(BadRequestException);
  });

  it('rejects invalid colors', () => {
    const input = configuration();

    expect(() =>
      validate({
        ...input,
        objects: [
          {
            ...input.objects[0],
            color: 'invalid-color',
          },
        ],
      }),
    ).toThrow(BadRequestException);
  });

  it('rejects unknown asset references', () => {
    const input = configuration();

    expect(() =>
      validate({
        ...input,
        objects: [
          {
            ...input.objects[0],
            primitive: 'ASSET',
            assetId: randomUUID(),
          },
        ],
      }),
    ).toThrow(BadRequestException);
  });

  it('rejects arbitrary asset URLs', () => {
    const input = configuration();

    expect(() =>
      validate({
        ...input,
        assets: [
          {
            assetId: randomUUID(),
            version: 1,
            format: 'GLB',
            url: 'https://example.com/model.glb',
          },
        ],
      }),
    ).toThrow(BadRequestException);
  });

  it('rejects out-of-range default parameters', () => {
    const input = configuration();

    expect(() =>
      validate({
        ...input,
        parameters: [
          {
            ...input.parameters[0],
            defaultValue: 100,
          },
        ],
      }),
    ).toThrow(BadRequestException);
  });

  it('rejects invalid parameter step sizes', () => {
    const input = configuration();

    expect(() =>
      validate({
        ...input,
        parameters: [
          {
            ...input.parameters[0],
            step: 100,
          },
        ],
      }),
    ).toThrow(BadRequestException);
  });

  it('requires learning objectives', () => {
    expect(() =>
      validate({
        ...configuration(),
        learningObjectiveIds: [],
      }),
    ).toThrow(BadRequestException);
  });

  it('requires valid objective identifiers', () => {
    expect(() =>
      validate({
        ...configuration(),
        learningObjectiveIds: ['invalid'],
      }),
    ).toThrow(BadRequestException);
  });

  it('rejects missing accessibility configuration', () => {
    expect(() =>
      validate({
        ...configuration(),
        accessibility: undefined,
      }),
    ).toThrow(BadRequestException);
  });

  it('rejects orbit interaction for SVG rendering', () => {
    expect(() => validateExperienceConfiguration(configuration(), LEARNING_RENDERER.SVG)).toThrow(
      BadRequestException,
    );
  });

  it('rejects draggable objects without drag capability', () => {
    const input = configuration();

    expect(() =>
      validate({
        ...input,
        objects: [
          {
            ...input.objects[0],
            draggable: true,
          },
        ],
      }),
    ).toThrow(BadRequestException);
  });

  it('rejects numeric string coercion', () => {
    const input = configuration();

    expect(() =>
      validate({
        ...input,
        parameters: [
          {
            ...input.parameters[0],
            defaultValue: '4',
          },
        ],
      }),
    ).toThrow(BadRequestException);
  });
});
