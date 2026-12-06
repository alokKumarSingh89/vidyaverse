import 'reflect-metadata';

import { plainToInstance } from 'class-transformer';

import { validate } from 'class-validator';

import { describe, expect, it } from 'vitest';

import { ListSessionsQueryDto } from './session-management.dto.js';

describe('ListSessionsQueryDto', () => {
  async function validateQuery(input: Record<string, unknown>) {
    const dto = plainToInstance(
      ListSessionsQueryDto,

      input,
    );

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

  it('uses default pagination', async () => {
    const { dto, errors } = await validateQuery({});

    expect(errors).toHaveLength(0);

    expect(dto.limit).toBe(20);

    expect(dto.offset).toBe(0);
  });

  it('converts query strings into numbers', async () => {
    const { dto, errors } = await validateQuery({
      limit: '50',

      offset: '100',
    });

    expect(errors).toHaveLength(0);

    expect(dto.limit).toBe(50);

    expect(dto.offset).toBe(100);
  });

  it.each([
    { limit: '0' },

    { limit: '-1' },

    { limit: '101' },

    { limit: '1.5' },

    { limit: 'invalid' },

    { offset: '-1' },

    { offset: '10001' },

    { offset: '1.5' },

    { offset: 'invalid' },
  ])('rejects invalid pagination %j', async (input) => {
    const { errors } = await validateQuery(input);

    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejects unexpected properties', async () => {
    const { errors } = await validateQuery({
      userId: 'another-user',
    });

    expect(errors.length).toBeGreaterThan(0);
  });
});
