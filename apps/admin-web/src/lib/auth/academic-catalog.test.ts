import { describe, expect, it } from 'vitest';

import {
  ACADEMIC_RESOURCES,
  canAccessAcademicCatalog,
  canManageCatalog,
  catalogPermission,
  parseEducationSystemForm,
} from './academic-catalog';

import { canAccessAdmin } from './permissions';

function form(overrides: Record<string, string> = {}): FormData {
  const data = new FormData();

  const values = {
    code: 'INDIA',
    name: 'Indian education system',
    countryCode: 'IN',
    description: '',
    status: 'ACTIVE',
    ...overrides,
  };

  for (const [key, value] of Object.entries(values)) {
    data.set(key, value);
  }

  return data;
}

describe('academic catalog permissions', () => {
  it('supports nine resources', () => {
    expect(ACADEMIC_RESOURCES).toHaveLength(9);
  });

  it('generates the correct delete permission', () => {
    expect(catalogPermission('education-systems', 'delete')).toBe(
      'curriculum.education-system.delete',
    );
  });

  it('does not infer delete permission from read permission', () => {
    expect(
      canManageCatalog(['curriculum.education-system.read'], 'education-systems', 'delete'),
    ).toBe(false);
  });

  it('does not infer update permission from create permission', () => {
    expect(
      canManageCatalog(['curriculum.education-system.create'], 'education-systems', 'update'),
    ).toBe(false);
  });

  it('keeps resource permissions independent', () => {
    expect(canManageCatalog(['curriculum.subject.delete'], 'education-systems', 'delete')).toBe(
      false,
    );
  });

  it('allows catalog-only access', () => {
    expect(canAccessAcademicCatalog(['curriculum.subject.read'])).toBe(true);
  });

  it('allows create-only catalog access', () => {
    expect(canAccessAcademicCatalog(['curriculum.education-system.create'])).toBe(true);
  });

  it('rejects unknown catalog permissions', () => {
    expect(canAccessAcademicCatalog(['curriculum.unknown.delete'])).toBe(false);
  });

  it('allows catalog-only stakeholders into Admin Web', () => {
    expect(canAccessAdmin(['curriculum.education-system.read'])).toBe(true);
  });

  it('preserves existing curriculum access', () => {
    expect(canAccessAdmin(['curriculum.read'])).toBe(true);
  });

  it('rejects accounts without admin permissions', () => {
    expect(canAccessAdmin([])).toBe(false);
  });
});

describe('education system form validation', () => {
  it('accepts valid information', () => {
    expect(parseEducationSystemForm(form())).toEqual({
      code: 'INDIA',
      name: 'Indian education system',
      countryCode: 'IN',
      description: null,
      status: 'ACTIVE',
    });
  });

  it('normalizes codes and names', () => {
    expect(
      parseEducationSystemForm(
        form({
          code: ' india ',
          name: ' India ',
          countryCode: 'in',
        }),
      ),
    ).toMatchObject({
      code: 'INDIA',
      name: 'India',
      countryCode: 'IN',
    });
  });

  it.each<Record<string, string>>([
    { code: '' },
    { code: 'INVALID CODE' },
    { code: 'A'.repeat(51) },
    { name: '   ' },
    { name: 'A'.repeat(201) },
    { countryCode: 'IND' },
    { status: 'DELETED' },
    { description: 'A'.repeat(2001) },
  ])('rejects invalid input: %j', (input) => {
    expect(parseEducationSystemForm(form(input))).toBeNull();
  });

  it('allows nullable country and description', () => {
    expect(parseEducationSystemForm(form({ countryCode: '', description: '' }))).toMatchObject({
      countryCode: null,
      description: null,
    });
  });

  it('rejects missing required fields', () => {
    const data = form();

    data.delete('name');

    expect(parseEducationSystemForm(data)).toBeNull();
  });
});
