import Joi from 'joi';

import { INTERACTION_CAPABILITY } from '../constants/learning-experience.constants.js';

const identifier = Joi.string()
  .pattern(/^[a-zA-Z][a-zA-Z0-9_-]{0,79}$/)
  .required();

const localizationKey = Joi.string()
  .pattern(/^[a-zA-Z0-9_.-]+$/)
  .max(200)
  .required();

const finiteNumber = Joi.number().min(-1000000).max(1000000).required();

const vector3Schema = Joi.object({
  x: finiteNumber,
  y: finiteNumber,
  z: finiteNumber,
}).unknown(false);

const cameraSchema = Joi.object({
  position: vector3Schema.required(),
  target: vector3Schema.required(),

  fieldOfView: Joi.number().min(10).max(120).required(),

  minDistance: Joi.number().positive().max(100000).required(),

  maxDistance: Joi.number().greater(Joi.ref('minDistance')).max(100000).required(),
}).unknown(false);

const parameterSchema = Joi.object({
  key: identifier,

  labelKey: localizationKey,

  minimum: finiteNumber,

  maximum: finiteNumber.greater(Joi.ref('minimum')),

  defaultValue: finiteNumber.min(Joi.ref('minimum')).max(Joi.ref('maximum')),

  step: Joi.number().positive().max(1000000).required(),

  unit: Joi.string().max(30).optional(),
}).unknown(false);

const assetSchema = Joi.object({
  assetId: Joi.string().uuid().required(),

  version: Joi.number().integer().positive().required(),

  format: Joi.string().valid('GLB', 'GLTF', 'SVG', 'PNG', 'WEBP', 'KTX2', 'MP3', 'OGG').required(),
}).unknown(false);

const objectSchema = Joi.object({
  id: identifier,

  primitive: Joi.string()
    .valid('CUBE', 'SPHERE', 'CYLINDER', 'CONE', 'PLANE', 'TORUS', 'CAPSULE', 'ASSET')
    .required(),

  assetId: Joi.when('primitive', {
    is: 'ASSET',

    // oxlint-disable-next-line unicorn/no-thenable -- Joi conditional schema option
    then: Joi.string().uuid().required(),

    otherwise: Joi.forbidden(),
  }),

  position: vector3Schema.required(),

  rotation: vector3Schema.required(),

  scale: Joi.object({
    x: Joi.number().positive().max(10000).required(),
    y: Joi.number().positive().max(10000).required(),
    z: Joi.number().positive().max(10000).required(),
  }).required(),

  color: Joi.string()
    .pattern(/^#[0-9a-fA-F]{6}$/)
    .optional(),

  labelKey: localizationKey.optional(),

  selectable: Joi.boolean().required(),

  draggable: Joi.boolean().required(),
}).unknown(false);

const accessibilitySchema = Joi.object({
  keyboardSupported: Joi.boolean().required(),

  touchSupported: Joi.boolean().required(),

  reducedMotionSupported: Joi.boolean().required(),

  descriptionKey: localizationKey,

  alternativeExperienceId: Joi.string().uuid().optional(),
}).unknown(false);

export const experienceConfigurationSchema = Joi.object({
  schemaVersion: Joi.number().valid(1).required(),

  titleKey: localizationKey,

  descriptionKey: localizationKey,

  capabilities: Joi.array()
    .items(Joi.string().valid(...Object.values(INTERACTION_CAPABILITY)))
    .unique()
    .min(1)
    .max(30)
    .required(),

  camera: cameraSchema.optional(),

  objects: Joi.array().items(objectSchema).unique('id').max(200).required(),

  assets: Joi.array().items(assetSchema).unique('assetId').max(100).required(),

  parameters: Joi.array().items(parameterSchema).unique('key').max(50).required(),

  accessibility: accessibilitySchema.required(),

  learningObjectiveIds: Joi.array().items(Joi.string().uuid()).unique().min(1).max(50).required(),
})
  .unknown(false)
  .required();
