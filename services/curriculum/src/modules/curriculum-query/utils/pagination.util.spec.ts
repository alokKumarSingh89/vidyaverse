import { BadRequestException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { createPaginatedResult, getPagination } from './pagination.util.js';

describe('Curriculum pagination', () => {
  it('calculates first page offset', () => {
    expect(getPagination({ page: 1, limit: 20 })).toEqual({
      skip: 0,
      take: 20,
    });
  });

  it('calculates subsequent page offset', () => {
    expect(getPagination({ page: 3, limit: 20 })).toEqual({
      skip: 40,
      take: 20,
    });
  });

  it('supports maximum pagination limits', () => {
    expect(getPagination({ page: 1000, limit: 100 })).toEqual({
      skip: 99900,
      take: 100,
    });
  });

  it.each([
    { page: 0, limit: 20 },
    { page: -1, limit: 20 },
    { page: 1001, limit: 20 },
    { page: 1.5, limit: 20 },
    { page: NaN, limit: 20 },
    { page: Infinity, limit: 20 },
    { page: 1, limit: 0 },
    { page: 1, limit: -1 },
    { page: 1, limit: 101 },
    { page: 1, limit: 1.5 },
  ])('rejects invalid pagination %j', (query) => {
    expect(() => getPagination(query)).toThrow(BadRequestException);
  });

  it('creates pagination metadata', () => {
    expect(createPaginatedResult([{ id: 'item-1' }], 45, { page: 2, limit: 20 })).toEqual({
      items: [{ id: 'item-1' }],

      pagination: {
        page: 2,
        limit: 20,
        total: 45,
        totalPages: 3,
        hasNext: true,
        hasPrevious: true,
      },
    });
  });

  it('handles empty result sets', () => {
    expect(createPaginatedResult([], 0, { page: 1, limit: 20 }).pagination).toEqual({
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 0,
      hasNext: false,
      hasPrevious: false,
    });
  });

  it('identifies the final page', () => {
    const result = createPaginatedResult(['item'], 41, { page: 3, limit: 20 });

    expect(result.pagination.hasNext).toBe(false);
    expect(result.pagination.hasPrevious).toBe(true);
  });

  it('supports requests beyond the final page', () => {
    const result = createPaginatedResult([], 10, { page: 2, limit: 20 });

    expect(result.items).toEqual([]);
    expect(result.pagination.hasNext).toBe(false);
  });
});
