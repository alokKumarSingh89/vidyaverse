import 'reflect-metadata';

import { plainToInstance } from 'class-transformer';

import { validate } from 'class-validator';

import { describe, expect, it } from 'vitest';

import { ListDevicesQueryDto } from './device-management.dto.js';

describe('ListDevicesQueryDto', () => {
  async function validateQuery(input: Record<string, unknown>) {
    const dto = plainToInstance(ListDevicesQueryDto, input);

    const errors = await validate(dto, {
      whitelist: true,

      forbidNonWhitelisted: true,

      forbidUnknownValues: true,
    });

    return {
      dto,

      errors,
    };
  }

  it('uses default query values', async () => {
    const { dto, errors } = await validateQuery({});

    expect(errors).toHaveLength(0);

    expect(dto.limit).toBe(20);

    expect(dto.offset).toBe(0);

    expect(dto.includeRevoked).toBe(false);
  });

  it('parses integer query values', async () => {
    const { dto, errors } = await validateQuery({
      limit: '50',

      offset: '100',
    });

    expect(errors).toHaveLength(0);

    expect(dto.limit).toBe(50);

    expect(dto.offset).toBe(100);
  });

  it.each([
    ['true', true],

    ['false', false],
  ])('parses includeRevoked=%s', async (value, expected) => {
    const { dto, errors } = await validateQuery({
      includeRevoked: value,
    });

    expect(errors).toHaveLength(0);

    expect(dto.includeRevoked).toBe(expected);
  });

  it.each([
    { limit: '0' },

    { limit: '101' },

    { limit: '-1' },

    { limit: '1.5' },

    { limit: '1e2' },

    { limit: '0x10' },

    { limit: '' },

    { limit: null },

    { limit: ['10', '20'] },

    { offset: '-1' },

    { offset: '10001' },

    { offset: '' },

    { offset: null },

    { includeRevoked: 'yes' },

    { includeRevoked: '1' },

    { includeRevoked: null },

    { includeRevoked: ['true', 'false'] },

    { userId: 'another-user' },
  ])('rejects invalid query %j', async (input) => {
    const { errors } = await validateQuery(input);

    expect(errors.length).toBeGreaterThan(0);
  });
});
