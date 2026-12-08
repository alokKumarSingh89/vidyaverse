import { describe, expect, it } from 'vitest';

import {
  INTERACTION_CAPABILITY,
  LEARNING_EXPERIENCE_TYPE,
  LEARNING_RENDERER,
} from './learning-experience.constants.js';

describe('Interactive learning capabilities', () => {
  it.each([
    'ORBIT',
    'ROTATE',
    'ZOOM',
    'PAN',
    'SELECT',
    'DRAG',
    'EXPLODE',
    'CROSS_SECTION',
    'ADJUST_PARAMETER',
    'ASSEMBLE',
    'DISASSEMBLE',
    'EXPERIMENT',
  ] as const)('supports %s interaction', (capability) => {
    expect(INTERACTION_CAPABILITY[capability]).toBe(capability);
  });

  it.each([
    'INTERACTIVE_2D',
    'INTERACTIVE_3D',
    'SIMULATION',
    'VIRTUAL_LAB',
    'INTERACTIVE_STORY',
    'EDUCATIONAL_GAME',
    'ENGINEERING_ASSEMBLY',
    'AUGMENTED_REALITY',
    'VIRTUAL_REALITY',
  ] as const)('supports %s experiences', (type) => {
    expect(LEARNING_EXPERIENCE_TYPE[type]).toBe(type);
  });

  it('supports browser-based 3D rendering', () => {
    expect(LEARNING_RENDERER.THREE_JS).toBe('THREE_JS');
  });

  it('supports physics simulations', () => {
    expect(LEARNING_RENDERER.PHYSICS_3D).toBe('PHYSICS_3D');
  });

  it('supports lightweight 2D rendering', () => {
    expect(LEARNING_RENDERER.SVG).toBe('SVG');

    expect(LEARNING_RENDERER.CANVAS_2D).toBe('CANVAS_2D');
  });

  it('has unique interaction capability identifiers', () => {
    const values = Object.values(INTERACTION_CAPABILITY);

    expect(new Set(values).size).toBe(values.length);
  });
});
