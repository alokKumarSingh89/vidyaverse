import { INTERACTION_CAPABILITY } from '../../../src/modules/learning-concept/constants/learning-experience.constants.js';

export function createCubeExperienceConfiguration(learningObjectiveIds: readonly string[]) {
  return {
    schemaVersion: 1,

    titleKey: 'geometry.cube.title',

    descriptionKey: 'geometry.cube.description',

    capabilities: [
      INTERACTION_CAPABILITY.ORBIT,
      INTERACTION_CAPABILITY.ROTATE,
      INTERACTION_CAPABILITY.ZOOM,
      INTERACTION_CAPABILITY.PAN,
      INTERACTION_CAPABILITY.SELECT,
      INTERACTION_CAPABILITY.RESIZE,
      INTERACTION_CAPABILITY.MEASURE,
      INTERACTION_CAPABILITY.TOGGLE_LABELS,
      INTERACTION_CAPABILITY.ADJUST_PARAMETER,
      INTERACTION_CAPABILITY.RESET,
    ],

    camera: {
      position: {
        x: 6,
        y: 5,
        z: 6,
      },

      target: {
        x: 0,
        y: 0,
        z: 0,
      },

      fieldOfView: 45,

      minDistance: 2,

      maxDistance: 30,
    },

    objects: [
      {
        id: 'main-cube',

        primitive: 'CUBE',

        position: {
          x: 0,
          y: 0,
          z: 0,
        },

        rotation: {
          x: 0,
          y: 0,
          z: 0,
        },

        scale: {
          x: 2,
          y: 2,
          z: 2,
        },

        color: '#4F46E5',

        labelKey: 'geometry.cube.object',

        selectable: true,

        draggable: false,
      },
    ],

    assets: [],

    parameters: [
      {
        key: 'sideLength',

        labelKey: 'geometry.cube.sideLength',

        minimum: 1,

        maximum: 10,

        defaultValue: 4,

        step: 0.5,

        unit: 'cm',
      },
    ],

    accessibility: {
      keyboardSupported: true,

      touchSupported: true,

      reducedMotionSupported: true,

      descriptionKey: 'geometry.cube.accessibility.description',
    },

    learningObjectiveIds: [...learningObjectiveIds],
  };
}
