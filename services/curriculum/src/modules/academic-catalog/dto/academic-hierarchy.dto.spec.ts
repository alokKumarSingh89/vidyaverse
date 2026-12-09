import 'reflect-metadata';

import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';

import { SaveAcademicProgramDto } from './academic-program.dto.js';
import { SaveAcademicLevelDto } from './academic-level.dto.js';
import { SaveAcademicTermDto } from './academic-term.dto.js';

const id = '8d68b700-f851-4c5c-bd93-38464fd29b81';

const common = {
  code: 'TEST',
  name: 'Test academic record',
  status: 'ACTIVE',
};

const program = {
  ...common,
  academicAuthorityId: id,
  educationStageId: id,
  type: 'BACHELOR',
  deliveryMode: 'FULL_TIME',
  durationMonths: 48,
};

const level = {
  ...common,
  academicProgramId: id,
  type: 'YEAR',
  sortOrder: 1,
};

const term = {
  ...common,
  academicLevelId: id,
  type: 'SEMESTER',
  sortOrder: 1,
};

const options = {
  whitelist: true,
  forbidNonWhitelisted: true,
};

describe('Academic program validation', () => {
  it('accepts a valid academic program', async () => {
    expect(await validate(plainToInstance(SaveAcademicProgramDto, program), options)).toHaveLength(
      0,
    );
  });

  it.each([0, -1, 241, 1.5, '48'])('rejects invalid duration %s', async (durationMonths) => {
    expect(
      await validate(
        plainToInstance(SaveAcademicProgramDto, {
          ...program,
          durationMonths,
        }),
        options,
      ),
    ).not.toHaveLength(0);
  });

  it('accepts a nullable duration', async () => {
    expect(
      await validate(
        plainToInstance(SaveAcademicProgramDto, {
          ...program,
          durationMonths: null,
        }),
        options,
      ),
    ).toHaveLength(0);
  });

  it('rejects an invalid authority', async () => {
    expect(
      await validate(
        plainToInstance(SaveAcademicProgramDto, {
          ...program,
          academicAuthorityId: 'invalid',
        }),
        options,
      ),
    ).not.toHaveLength(0);
  });

  it('rejects an unsupported program type', async () => {
    expect(
      await validate(
        plainToInstance(SaveAcademicProgramDto, {
          ...program,
          type: 'UNKNOWN',
        }),
        options,
      ),
    ).not.toHaveLength(0);
  });
});

describe('Academic level validation', () => {
  it('accepts a valid academic level', async () => {
    expect(await validate(plainToInstance(SaveAcademicLevelDto, level), options)).toHaveLength(0);
  });

  it.each([-1, 10001, 1.5])('rejects invalid sort order %s', async (sortOrder) => {
    expect(
      await validate(
        plainToInstance(SaveAcademicLevelDto, {
          ...level,
          sortOrder,
        }),
        options,
      ),
    ).not.toHaveLength(0);
  });

  it('rejects unsupported description fields', async () => {
    expect(
      await validate(
        plainToInstance(SaveAcademicLevelDto, {
          ...level,
          description: 'Unsupported',
        }),
        options,
      ),
    ).not.toHaveLength(0);
  });
});

describe('Academic term validation', () => {
  it('accepts a valid academic term', async () => {
    expect(await validate(plainToInstance(SaveAcademicTermDto, term), options)).toHaveLength(0);
  });

  it('rejects client-supplied program identifiers', async () => {
    expect(
      await validate(
        plainToInstance(SaveAcademicTermDto, {
          ...term,
          academicProgramId: id,
        }),
        options,
      ),
    ).not.toHaveLength(0);
  });

  it('rejects an invalid level identifier', async () => {
    expect(
      await validate(
        plainToInstance(SaveAcademicTermDto, {
          ...term,
          academicLevelId: 'invalid',
        }),
        options,
      ),
    ).not.toHaveLength(0);
  });

  it('rejects an unsupported term type', async () => {
    expect(
      await validate(
        plainToInstance(SaveAcademicTermDto, {
          ...term,
          type: 'UNKNOWN',
        }),
        options,
      ),
    ).not.toHaveLength(0);
  });
});
