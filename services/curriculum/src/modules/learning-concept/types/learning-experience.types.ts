import type {
  InteractionCapability,
  LearningExperienceType,
  LearningRenderer,
} from '../constants/learning-experience.constants.js';

export interface Vector3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface ExperienceCameraConfiguration {
  readonly position: Vector3;
  readonly target: Vector3;
  readonly fieldOfView: number;
  readonly minDistance: number;
  readonly maxDistance: number;
}

export interface NumericSimulationParameter {
  readonly key: string;
  readonly labelKey: string;
  readonly defaultValue: number;
  readonly minimum: number;
  readonly maximum: number;
  readonly step: number;
  readonly unit?: string;
}

export interface ExperienceAssetReference {
  readonly assetId: string;
  readonly version: number;

  readonly format: 'GLB' | 'GLTF' | 'SVG' | 'PNG' | 'WEBP' | 'KTX2' | 'MP3' | 'OGG';
}

export interface ExperienceAccessibility {
  readonly keyboardSupported: boolean;
  readonly touchSupported: boolean;
  readonly reducedMotionSupported: boolean;
  readonly alternativeExperienceId?: string;
  readonly descriptionKey: string;
}

export interface LearningExperienceDefinition {
  readonly id: string;
  readonly schemaVersion: 1;
  readonly version: number;

  readonly conceptId: string;

  readonly type: LearningExperienceType;

  readonly renderer: LearningRenderer;
  readonly rendererVersion: string;

  readonly titleKey: string;
  readonly descriptionKey: string;

  readonly capabilities: readonly InteractionCapability[];

  readonly assets: readonly ExperienceAssetReference[];

  readonly camera?: ExperienceCameraConfiguration;

  readonly parameters: readonly NumericSimulationParameter[];

  readonly accessibility: ExperienceAccessibility;

  readonly learningObjectiveIds: readonly string[];
}
