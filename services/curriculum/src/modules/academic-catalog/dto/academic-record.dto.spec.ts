import 'reflect-metadata';

import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';

import { SaveEducationStageDto } from './education-stage.dto.js';
import { SaveAcademicAuthorityDto } from './academic-authority.dto.js';

const common = {
  code: 'TEST',
  name: 'Test record',
  status: 'ACTIVE',
};

const authority = {
  ...common,
  educationSystemId: '8d68b700-f851-4c5c-bd93-38464fd29b81',
  type: 'SCHOOL_BOARD',
};

describe('Education stage validation', () => {
  it('accepts valid stage information', async () => {
    const dto = plainToInstance(SaveEducationStageDto, {
      ...common,
      sortOrder: 10,
    });

    expect(await validate(dto)).toHaveLength(0);
  });

  it.each([-1, 10001, 1.5, 'invalid', null])(
    'rejects invalid sort order: %s',
    async (sortOrder) => {
      const dto = plainToInstance(SaveEducationStageDto, {
        ...common,
        sortOrder,
      });

      expect(await validate(dto)).not.toHaveLength(0);
    },
  );

  it('rejects blank names', async () => {
    const dto = plainToInstance(SaveEducationStageDto, {
      ...common,
      name: ' ',
      sortOrder: 10,
    });

    expect(await validate(dto)).not.toHaveLength(0);
  });
});

describe('Academic authority validation', () => {
  it('accepts valid authority information', async () => {
    const dto = plainToInstance(SaveAcademicAuthorityDto, authority);

    expect(await validate(dto)).toHaveLength(0);
  });

  it('accepts an HTTPS website', async () => {
    const dto = plainToInstance(SaveAcademicAuthorityDto, {
      ...authority,
      website: 'https://www.example.org',
    });

    expect(await validate(dto)).toHaveLength(0);
  });

  it.each(['javascript:alert(1)', 'ftp://example.org', 'https://user:password@example.org'])(
    'rejects unsafe website: %s',
    async (website) => {
      const dto = plainToInstance(SaveAcademicAuthorityDto, {
        ...authority,
        website,
      });

      expect(await validate(dto)).not.toHaveLength(0);
    },
  );

  it('rejects invalid parent IDs', async () => {
    const dto = plainToInstance(SaveAcademicAuthorityDto, {
      ...authority,
      educationSystemId: 'invalid',
    });

    expect(await validate(dto)).not.toHaveLength(0);
  });

  it('rejects unknown authority types', async () => {
    const dto = plainToInstance(SaveAcademicAuthorityDto, {
      ...authority,
      type: 'INVALID',
    });

    expect(await validate(dto)).not.toHaveLength(0);
  });

  it('rejects non-string optional fields', async () => {
    const dto = plainToInstance(SaveAcademicAuthorityDto, {
      ...authority,
      description: false,
    });

    expect(await validate(dto)).not.toHaveLength(0);
  });
});
