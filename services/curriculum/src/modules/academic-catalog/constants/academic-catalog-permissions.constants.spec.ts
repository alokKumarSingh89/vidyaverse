import { describe, expect, it } from 'vitest';

import { CURRICULUM_PERMISSION } from '../../authorization/constants/curriculum-permission.constants.js';

import {
  ACADEMIC_CATALOG_PERMISSIONS,
  getAcademicCatalogPermission,
  type AcademicCatalogResource,
} from './academic-catalog-permissions.constants.js';

describe('Academic catalog permissions', () => {
  const resources = Object.keys(ACADEMIC_CATALOG_PERMISSIONS) as AcademicCatalogResource[];

  it('supports all nine academic resources', () => {
    expect(resources).toHaveLength(9);
  });

  it.each(resources)('supports independent CRUD permissions for %s', (resource) => {
    const permissions = ACADEMIC_CATALOG_PERMISSIONS[resource];

    expect(Object.keys(permissions).sort()).toEqual(['create', 'delete', 'read', 'update']);

    expect(new Set(Object.values(permissions)).size).toBe(4);
  });

  it('contains 36 unique catalog permissions', () => {
    const permissions = Object.values(ACADEMIC_CATALOG_PERMISSIONS).flatMap((resource) =>
      Object.values(resource),
    );

    expect(permissions).toHaveLength(36);
    expect(new Set(permissions).size).toBe(36);
  });

  it('registers every permission in the Curriculum catalog', () => {
    const registered = new Set<string>(Object.values(CURRICULUM_PERMISSION));

    for (const resource of resources) {
      for (const permission of Object.values(ACADEMIC_CATALOG_PERMISSIONS[resource])) {
        expect(registered.has(permission)).toBe(true);
      }
    }
  });

  it('resolves the subject deletion permission', () => {
    expect(getAcademicCatalogPermission('subjects', 'delete')).toBe('curriculum.subject.delete');
  });

  it('keeps create and delete permissions independent', () => {
    expect(getAcademicCatalogPermission('subjects', 'create')).not.toBe(
      getAcademicCatalogPermission('subjects', 'delete'),
    );
  });

  it('does not replace existing Curriculum permissions', () => {
    expect(CURRICULUM_PERMISSION.READ).toBe('curriculum.read');
    expect(CURRICULUM_PERMISSION.CREATE).toBe('curriculum.create');
    expect(CURRICULUM_PERMISSION.UPDATE).toBe('curriculum.update');
  });

  it('defines the missing Curriculum deletion permission', () => {
    expect(CURRICULUM_PERMISSION.DELETE).toBe('curriculum.delete');
  });
});
