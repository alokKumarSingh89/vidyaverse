import 'reflect-metadata';

import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';

import { EducationSystemQueryDto, SaveEducationSystemDto } from './education-system.dto.js';

const valid = {
  code: 'INDIA',
  name: 'Indian education system',
  countryCode: 'IN',
  status: 'ACTIVE',
};

describe('SaveEducationSystemDto', () => {
  it('accepts valid education system data', async () => {
    const dto = plainToInstance(SaveEducationSystemDto, valid);

    expect(await validate(dto)).toHaveLength(0);
  });

  it('normalizes code, name and country code', async () => {
    const dto = plainToInstance(SaveEducationSystemDto, {
      ...valid,
      code: ' india ',
      name: ' Indian education system ',
      countryCode: 'in',
    });

    expect(await validate(dto)).toHaveLength(0);
    expect(dto.code).toBe('INDIA');
    expect(dto.name).toBe('Indian education system');
    expect(dto.countryCode).toBe('IN');
  });

  it.each(['', 'INVALID CODE', 'A'.repeat(51)])('rejects invalid code: %s', async (code) => {
    const dto = plainToInstance(SaveEducationSystemDto, {
      ...valid,
      code,
    });

    expect(await validate(dto)).not.toHaveLength(0);
  });

  it('rejects an empty name', async () => {
    const dto = plainToInstance(SaveEducationSystemDto, {
      ...valid,
      name: '   ',
    });

    expect(await validate(dto)).not.toHaveLength(0);
  });

  it('rejects invalid country codes', async () => {
    const dto = plainToInstance(SaveEducationSystemDto, {
      ...valid,
      countryCode: 'IND',
    });

    expect(await validate(dto)).not.toHaveLength(0);
  });

  it('accepts optional nullable fields', async () => {
    const dto = plainToInstance(SaveEducationSystemDto, {
      ...valid,
      countryCode: null,
      description: null,
    });

    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects unsupported statuses', async () => {
    const dto = plainToInstance(SaveEducationSystemDto, {
      ...valid,
      status: 'DELETED',
    });

    expect(await validate(dto)).not.toHaveLength(0);
  });

  it('rejects descriptions exceeding the maximum length', async () => {
    const dto = plainToInstance(SaveEducationSystemDto, {
      ...valid,
      description: 'A'.repeat(2001),
    });

    expect(await validate(dto)).not.toHaveLength(0);
  });
});

describe('EducationSystemQueryDto', () => {
  it('provides default pagination', async () => {
    const dto = plainToInstance(EducationSystemQueryDto, {});

    expect(await validate(dto)).toHaveLength(0);
    expect(dto.page).toBe(1);
    expect(dto.limit).toBe(20);
  });

  it('transforms pagination query strings', async () => {
    const dto = plainToInstance(EducationSystemQueryDto, {
      page: '2',
      limit: '50',
    });

    expect(await validate(dto)).toHaveLength(0);
    expect(dto.page).toBe(2);
    expect(dto.limit).toBe(50);
  });

  it.each([{ page: 0 }, { page: 1001 }, { limit: 101 }, { limit: -1 }, { page: 1.5 }])(
    'rejects invalid pagination: %j',
    async (input) => {
      const dto = plainToInstance(EducationSystemQueryDto, input);

      expect(await validate(dto)).not.toHaveLength(0);
    },
  );
});
