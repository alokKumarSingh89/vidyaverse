import { describe, expect, it } from 'vitest';

import { getResourceConfig, isManagedResource } from './resource-config';

import { initialCatalogValues, isSafeWebsite, parseCatalogRecord } from './record-validation';

const SYSTEM_ID = '8d68b700-f851-4c5c-bd93-38464fd29b81';

function form(values: Record<string, string>): FormData {
  const result = new FormData();

  for (const [key, value] of Object.entries(values)) {
    result.set(key, value);
  }

  return result;
}

const stage: Record<string, string> = {
  code: 'SECONDARY',
  name: 'Secondary education',
  status: 'ACTIVE',
  description: '',
  sortOrder: '10',
};

const authority: Record<string, string> = {
  code: 'CBSE',
  name: 'Central Board of Secondary Education',
  status: 'ACTIVE',
  description: '',
  shortName: 'CBSE',
  educationSystemId: SYSTEM_ID,
  type: 'SCHOOL_BOARD',
  website: 'https://www.cbse.gov.in',
};

describe('academic resource registry', () => {
  it.each(['education-stages', 'academic-authorities'])('recognizes %s', (resource) => {
    expect(isManagedResource(resource)).toBe(true);
  });

  it.each(['unknown', '../identity', '__proto__', 'constructor', 'education-systems'])(
    'rejects unsupported dynamic resource %s',
    (resource) => {
      expect(isManagedResource(resource)).toBe(false);
    },
  );

  it('marks the authority parent as immutable', () => {
    const config = getResourceConfig('academic-authorities');

    expect(config.fields.find((field) => field.name === 'educationSystemId')).toMatchObject({
      required: true,
      immutable: true,
      relation: 'education-systems',
    });
  });

  it('provides stage form defaults', () => {
    const values = initialCatalogValues(getResourceConfig('education-stages'));

    expect(values.status).toBe('ACTIVE');
    expect(values.sortOrder).toBe('0');
  });
});

describe('education stage form', () => {
  it('converts sort order to a number', () => {
    expect(parseCatalogRecord('education-stages', form(stage))).toEqual({
      success: true,
      data: {
        code: 'SECONDARY',
        name: 'Secondary education',
        status: 'ACTIVE',
        description: null,
        sortOrder: 10,
      },
    });
  });

  it.each<Record<string, string>>([
    { sortOrder: '-1' },
    { sortOrder: '1.5' },
    { sortOrder: '10001' },
    { sortOrder: '' },
    { sortOrder: 'abc' },
    { sortOrder: '1e2' },
    { code: 'INVALID CODE' },
    { name: '   ' },
    { status: 'DELETED' },
  ])('rejects invalid input %j', (override) => {
    const result = parseCatalogRecord('education-stages', form({ ...stage, ...override }));

    expect(result.success).toBe(false);
  });

  it('normalizes code and name', () => {
    const result = parseCatalogRecord(
      'education-stages',
      form({
        ...stage,
        code: ' secondary ',
        name: ' Secondary education ',
      }),
    );

    expect(result).toMatchObject({
      success: true,
      data: {
        code: 'SECONDARY',
        name: 'Secondary education',
      },
    });
  });

  it('ignores fields not present in the resource configuration', () => {
    const result = parseCatalogRecord(
      'education-stages',
      form({
        ...stage,
        isSuperAdmin: 'true',
        programCount: '0',
      }),
    );

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data).not.toHaveProperty('isSuperAdmin');
      expect(result.data).not.toHaveProperty('programCount');
    }
  });

  it('rejects duplicate field submissions', () => {
    const data = form(stage);

    data.append('code', 'OTHER');

    expect(parseCatalogRecord('education-stages', data).success).toBe(false);
  });
});

describe('academic authority form', () => {
  it('accepts a valid authority', () => {
    expect(parseCatalogRecord('academic-authorities', form(authority))).toMatchObject({
      success: true,
      data: {
        educationSystemId: SYSTEM_ID,
        type: 'SCHOOL_BOARD',
      },
    });
  });

  it.each<Record<string, string>>([
    { educationSystemId: '' },
    { educationSystemId: 'invalid' },
    { type: 'INVALID' },
    { website: 'javascript:alert(1)' },
    { website: 'ftp://example.org' },
    { website: 'https://user:password@example.org' },
    { shortName: 'A'.repeat(51) },
  ])('rejects invalid authority input %j', (override) => {
    const result = parseCatalogRecord('academic-authorities', form({ ...authority, ...override }));

    expect(result.success).toBe(false);
  });

  it('allows optional fields to be cleared', () => {
    expect(
      parseCatalogRecord(
        'academic-authorities',
        form({
          ...authority,
          shortName: '',
          website: '',
        }),
      ),
    ).toMatchObject({
      success: true,
      data: {
        shortName: null,
        website: null,
      },
    });
  });

  it('preserves existing immutable relationship values', () => {
    const values = initialCatalogValues(getResourceConfig('academic-authorities'), {
      educationSystemId: SYSTEM_ID,
    });

    expect(values.educationSystemId).toBe(SYSTEM_ID);
  });
});

describe('website validation', () => {
  it.each(['https://example.org', 'http://example.org'])('accepts %s', (website) => {
    expect(isSafeWebsite(website)).toBe(true);
  });

  it.each([
    'javascript:alert(1)',
    'data:text/html,test',
    'ftp://example.org',
    'https://user:pass@example.org',
    'not-a-url',
  ])('rejects %s', (website) => {
    expect(isSafeWebsite(website)).toBe(false);
  });
});
