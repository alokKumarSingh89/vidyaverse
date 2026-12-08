import { describe, expect, it } from 'vitest';

import { PUBLICATION_ACTION } from '../../publishing/constants/publication-action.constants.js';

import { CURRICULUM_PERMISSION } from './curriculum-permission.constants.js';

import { PUBLICATION_PERMISSION } from './publication-permission.constants.js';

describe('Curriculum permission constants', () => {
  it('defines unique curriculum permissions', () => {
    const permissions = Object.values(CURRICULUM_PERMISSION);

    expect(new Set(permissions).size).toBe(permissions.length);
  });

  it('uses the curriculum permission namespace', () => {
    for (const permission of Object.values(CURRICULUM_PERMISSION)) {
      expect(permission).toMatch(/^curriculum\./);
    }
  });

  it('maps every publication action', () => {
    expect(Object.keys(PUBLICATION_PERMISSION).sort()).toEqual(
      Object.values(PUBLICATION_ACTION).sort(),
    );
  });

  it('assigns independent publication permissions', () => {
    const permissions = Object.values(PUBLICATION_PERMISSION);

    expect(new Set(permissions).size).toBe(permissions.length);
  });

  it.each([
    [PUBLICATION_ACTION.SUBMIT_FOR_REVIEW, CURRICULUM_PERMISSION.SUBMIT_FOR_REVIEW],
    [PUBLICATION_ACTION.APPROVE, CURRICULUM_PERMISSION.APPROVE],
    [PUBLICATION_ACTION.REQUEST_CHANGES, CURRICULUM_PERMISSION.REQUEST_CHANGES],
    [PUBLICATION_ACTION.REOPEN_DRAFT, CURRICULUM_PERMISSION.REOPEN_DRAFT],
    [PUBLICATION_ACTION.PUBLISH, CURRICULUM_PERMISSION.PUBLISH],
    [PUBLICATION_ACTION.ARCHIVE, CURRICULUM_PERMISSION.ARCHIVE],
  ] as const)('maps %s to %s', (action, permission) => {
    expect(PUBLICATION_PERMISSION[action]).toBe(permission);
  });

  it('does not grant publishing through read permission', () => {
    expect(PUBLICATION_PERMISSION[PUBLICATION_ACTION.PUBLISH]).not.toBe(CURRICULUM_PERMISSION.READ);
  });

  it('does not grant publishing through update permission', () => {
    expect(PUBLICATION_PERMISSION[PUBLICATION_ACTION.PUBLISH]).not.toBe(
      CURRICULUM_PERMISSION.UPDATE,
    );
  });

  it('freezes the publication permission mapping', () => {
    expect(Object.isFrozen(PUBLICATION_PERMISSION)).toBe(true);
  });
});
