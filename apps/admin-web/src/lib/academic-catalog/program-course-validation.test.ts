import { describe, expect, it } from 'vitest';

import { getResourceConfig } from './resource-config';

import { initialCatalogValues, parseCatalogRecord } from './record-validation';

const termId = '8d68b700-f851-4c5c-bd93-38464fd29b81';
const subjectId = '8d68b700-f851-4c5c-bd93-38464fd29b82';
const specializationId = '8d68b700-f851-4c5c-bd93-38464fd29b83';

function courseForm(overrides: Record<string, string> = {}): FormData {
  const config = getResourceConfig('program-courses');

  const values = {
    ...initialCatalogValues(config),
    code: 'MATH101',
    academicTermId: termId,
    subjectId,
    academicSpecializationId: '',
    requirementType: 'CORE',
    credits: '3.50',
    theoryHours: '45',
    practicalHours: '15',
    sortOrder: '1',
    status: 'ACTIVE',
    ...overrides,
  };

  const form = new FormData();

  for (const [key, value] of Object.entries(values)) {
    form.set(key, value);
  }

  return form;
}

function parse(overrides: Record<string, string> = {}) {
  return parseCatalogRecord('program-courses', courseForm(overrides));
}

describe('Program course validation', () => {
  it('accepts a valid course', () => {
    expect(parse().success).toBe(true);
  });

  it('normalizes decimal credits', () => {
    const result = parse();

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.credits).toBe(3.5);
    }
  });

  it.each(['0', '0.01', '3', '3.5', '3.50', '9999.99'])('accepts credits %s', (credits) => {
    expect(parse({ credits }).success).toBe(true);
  });

  it.each(['-1', '3.555', '10000', '1e2', 'NaN', 'Infinity', '0x10', '3,50'])(
    'rejects invalid credits %s',
    (credits) => {
      expect(parse({ credits }).success).toBe(false);
    },
  );

  it('accepts unspecified credits', () => {
    const result = parse({ credits: '' });

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.credits).toBeNull();
    }
  });

  it('accepts an optional specialization', () => {
    const result = parse();

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.academicSpecializationId).toBeNull();
    }
  });

  it('accepts a valid specialization identifier', () => {
    expect(
      parse({
        academicSpecializationId: specializationId,
      }).success,
    ).toBe(true);
  });

  it('rejects an invalid specialization identifier', () => {
    expect(
      parse({
        academicSpecializationId: 'invalid',
      }).success,
    ).toBe(false);
  });

  it.each(['academicTermId', 'subjectId'])('requires %s', (field) => {
    expect(parse({ [field]: '' }).success).toBe(false);
  });

  it.each(['theoryHours', 'practicalHours', 'sortOrder'])(
    'rejects decimal values for %s',
    (field) => {
      expect(parse({ [field]: '1.5' }).success).toBe(false);
    },
  );

  it('normalizes the course code', () => {
    const result = parse({ code: ' math101 ' });

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.code).toBe('MATH101');
    }
  });

  it('rejects duplicate credit fields', () => {
    const form = courseForm();

    form.append('credits', '5.00');

    expect(parseCatalogRecord('program-courses', form).success).toBe(false);
  });

  it('does not forward client-supplied program identifiers', () => {
    const result = parse({
      academicProgramId: specializationId,
    });

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data).not.toHaveProperty('academicProgramId');
    }
  });

  it('does not require a separate course name', () => {
    const result = parse();

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data).not.toHaveProperty('name');
    }
  });

  it('protects all course relationships during editing', () => {
    const fields = getResourceConfig('program-courses').fields;

    const relationships = fields.filter((field) => field.kind === 'relation');

    expect(relationships).toHaveLength(3);

    expect(relationships.every((field) => field.immutable)).toBe(true);
  });
});
