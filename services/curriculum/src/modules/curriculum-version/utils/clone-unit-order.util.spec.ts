import { ConflictException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { orderUnitsForCloning } from './clone-unit-order.util.js';

describe('Curriculum clone unit ordering', () => {
  it('orders parents before children', () => {
    const result = orderUnitsForCloning([
      { id: 'C', parentUnitId: 'B' },
      { id: 'B', parentUnitId: 'A' },
      { id: 'A', parentUnitId: null },
    ]);

    expect(result.map((unit) => unit.id)).toEqual(['A', 'B', 'C']);
  });

  it('supports multiple root units', () => {
    const result = orderUnitsForCloning([
      { id: 'A', parentUnitId: null },
      { id: 'B', parentUnitId: null },
      { id: 'C', parentUnitId: 'A' },
    ]);

    expect(result.map((unit) => unit.id)).toEqual(['A', 'B', 'C']);
  });

  it('rejects missing parents', () => {
    expect(() =>
      orderUnitsForCloning([
        {
          id: 'A',
          parentUnitId: 'UNKNOWN',
        },
      ]),
    ).toThrow(ConflictException);
  });

  it('rejects duplicate units', () => {
    expect(() =>
      orderUnitsForCloning([
        { id: 'A', parentUnitId: null },
        { id: 'A', parentUnitId: null },
      ]),
    ).toThrow(ConflictException);
  });

  it('rejects self parenting', () => {
    expect(() => orderUnitsForCloning([{ id: 'A', parentUnitId: 'A' }])).toThrow(ConflictException);
  });

  it('rejects indirect cycles', () => {
    expect(() =>
      orderUnitsForCloning([
        { id: 'A', parentUnitId: 'C' },
        { id: 'B', parentUnitId: 'A' },
        { id: 'C', parentUnitId: 'B' },
      ]),
    ).toThrow(ConflictException);
  });

  it('rejects disconnected cycles', () => {
    expect(() =>
      orderUnitsForCloning([
        { id: 'ROOT', parentUnitId: null },
        { id: 'A', parentUnitId: 'B' },
        { id: 'B', parentUnitId: 'A' },
      ]),
    ).toThrow(ConflictException);
  });

  it('supports empty hierarchies', () => {
    expect(orderUnitsForCloning([])).toEqual([]);
  });

  it('supports deeply nested academic content', () => {
    const units = Array.from({ length: 10000 }, (_, index) => ({
      id: String(index),
      parentUnitId: index === 0 ? null : String(index - 1),
    }));

    const result = orderUnitsForCloning([...units].reverse());

    expect(result).toHaveLength(10000);

    expect(result[0]?.id).toBe('0');

    expect(result[9999]?.id).toBe('9999');
  });
});
