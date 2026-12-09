import { describe, expect, it } from 'vitest';

import { getResourceConfig, isManagedResource, type ManagedResource } from './resource-config';

import { initialCatalogValues, parseCatalogRecord } from './record-validation';

const id = '8d68b700-f851-4c5c-bd93-38464fd29b81';

function form(resource: ManagedResource, overrides: Record<string, string> = {}): FormData {
  const config = getResourceConfig(resource);

  const values = {
    ...initialCatalogValues(config),
    name: 'Test academic record',
    code: 'TEST',
    ...Object.fromEntries(
      config.fields.filter((field) => field.kind === 'relation').map((field) => [field.name, id]),
    ),
    ...overrides,
  };

  const result = new FormData();

  for (const [key, value] of Object.entries(values)) {
    result.set(key, value);
  }

  return result;
}

const resources = ['academic-programs', 'academic-levels', 'academic-terms'] as const;

describe('Academic hierarchy configuration', () => {
  it.each(resources)('registers %s', (resource) => {
    expect(isManagedResource(resource)).toBe(true);
  });

  it.each(resources)('validates %s', (resource) => {
    expect(parseCatalogRecord(resource, form(resource)).success).toBe(true);
  });

  it.each(resources)('protects immutable parent fields for %s', (resource) => {
    const parents = getResourceConfig(resource).fields.filter((field) => field.kind === 'relation');

    expect(parents.length).toBeGreaterThan(0);
    expect(parents.every((field) => field.immutable)).toBe(true);
  });

  it('requires both program parents', () => {
    const result = parseCatalogRecord(
      'academic-programs',
      form('academic-programs', {
        educationStageId: '',
      }),
    );

    expect(result.success).toBe(false);
  });

  it('converts program duration into a number', () => {
    const result = parseCatalogRecord(
      'academic-programs',
      form('academic-programs', {
        durationMonths: '48',
      }),
    );

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.durationMonths).toBe(48);
    }
  });

  it('accepts an optional empty duration', () => {
    const result = parseCatalogRecord(
      'academic-programs',
      form('academic-programs', {
        durationMonths: '',
      }),
    );

    expect(result.success).toBe(true);

    if (result.success) {
      expect(result.data.durationMonths).toBeNull();
    }
  });

  it.each(['0', '-1', '241', '1.5'])('rejects invalid duration %s', (durationMonths) => {
    expect(
      parseCatalogRecord('academic-programs', form('academic-programs', { durationMonths }))
        .success,
    ).toBe(false);
  });

  it('does not request a separate program for academic terms', () => {
    const fields = getResourceConfig('academic-terms').fields;

    expect(fields.some((field) => field.name === 'academicProgramId')).toBe(false);
  });

  it('does not include unsupported level descriptions', () => {
    expect(
      getResourceConfig('academic-levels').fields.some((field) => field.name === 'description'),
    ).toBe(false);
  });
});
