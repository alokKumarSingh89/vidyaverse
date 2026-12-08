import { ConflictException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { createCloneMapping, requireMappedId, mapNullableId } from './clone-mapping.util.js';

describe('Curriculum clone mapping', () => {
  it('generates new identifiers', () => {
    const mapping = createCloneMapping(['unit-a', 'unit-b']);

    expect(mapping.size).toBe(2);

    expect(mapping.get('unit-a')).not.toBe('unit-a');

    expect(mapping.get('unit-a')).not.toBe(mapping.get('unit-b'));
  });

  it('generates UUID identifiers', () => {
    const mapping = createCloneMapping(['a']);

    expect(mapping.get('a')).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it('rejects duplicate source identifiers', () => {
    expect(() => createCloneMapping(['a', 'a'])).toThrow(ConflictException);
  });

  it('rejects empty identifiers', () => {
    expect(() => createCloneMapping([''])).toThrow(ConflictException);
  });

  it('resolves known identifiers', () => {
    const mapping = new Map([['old', 'new']]);

    expect(requireMappedId(mapping, 'old')).toBe('new');
  });

  it('rejects missing references', () => {
    expect(() => requireMappedId(new Map(), 'unknown')).toThrow(ConflictException);
  });

  it('preserves null references', () => {
    expect(mapNullableId(new Map(), null)).toBeNull();
  });

  it('maps non-null references', () => {
    expect(mapNullableId(new Map([['old', 'new']]), 'old')).toBe('new');
  });

  it('supports empty mappings', () => {
    expect(createCloneMapping([]).size).toBe(0);
  });
});
