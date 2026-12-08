import { BadRequestException } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

import { experienceConfigurationSchema } from '../schemas/experience-configuration.schema.js';

import {
  INTERACTION_CAPABILITY,
  LEARNING_RENDERER,
  type LearningRenderer,
} from '../constants/learning-experience.constants.js';

interface ValidatedConfiguration {
  capabilities: string[];

  camera?: {
    position: {
      x: number;
      y: number;
      z: number;
    };

    target: {
      x: number;
      y: number;
      z: number;
    };
  };

  objects: {
    id: string;
    primitive: string;
    assetId?: string;
    selectable: boolean;
    draggable: boolean;
  }[];

  assets: {
    assetId: string;
    format: string;
  }[];

  parameters: {
    minimum: number;
    maximum: number;
    step: number;
  }[];
}

function invalidConfiguration(): never {
  throw new BadRequestException('Invalid interactive learning configuration');
}

export function validateExperienceConfiguration(
  input: unknown,
  renderer: LearningRenderer,
): Prisma.InputJsonObject {
  if (!Object.values(LEARNING_RENDERER).includes(renderer)) {
    invalidConfiguration();
  }

  const result = experienceConfigurationSchema.validate(input, {
    abortEarly: false,
    convert: false,
    stripUnknown: false,
  });

  if (result.error) {
    invalidConfiguration();
  }

  const configuration = result.value as ValidatedConfiguration;

  const is3DRenderer = [
    LEARNING_RENDERER.THREE_JS,
    LEARNING_RENDERER.PHYSICS_3D,
    LEARNING_RENDERER.WEB_XR,
  ].some((value) => value === renderer);

  if (is3DRenderer && !configuration.camera) {
    invalidConfiguration();
  }

  if (configuration.camera) {
    const { position, target } = configuration.camera;

    if (position.x === target.x && position.y === target.y && position.z === target.z) {
      invalidConfiguration();
    }
  }

  if (!is3DRenderer && configuration.capabilities.includes(INTERACTION_CAPABILITY.ORBIT)) {
    invalidConfiguration();
  }

  const assets = new Map(configuration.assets.map((asset) => [asset.assetId, asset]));

  for (const object of configuration.objects) {
    if (object.primitive === 'ASSET') {
      const asset = object.assetId ? assets.get(object.assetId) : undefined;

      if (!asset) {
        invalidConfiguration();
      }

      if (is3DRenderer && !['GLB', 'GLTF'].includes(asset.format)) {
        invalidConfiguration();
      }
    }

    if (object.draggable && !configuration.capabilities.includes(INTERACTION_CAPABILITY.DRAG)) {
      invalidConfiguration();
    }

    if (object.selectable && !configuration.capabilities.includes(INTERACTION_CAPABILITY.SELECT)) {
      invalidConfiguration();
    }
  }

  for (const parameter of configuration.parameters) {
    if (parameter.step > parameter.maximum - parameter.minimum) {
      invalidConfiguration();
    }
  }

  if (
    configuration.parameters.length > 0 &&
    !configuration.capabilities.includes(INTERACTION_CAPABILITY.ADJUST_PARAMETER)
  ) {
    invalidConfiguration();
  }

  const serialized = JSON.stringify(result.value);

  if (Buffer.byteLength(serialized, 'utf8') > 262144) {
    invalidConfiguration();
  }

  return JSON.parse(serialized) as Prisma.InputJsonObject;
}
