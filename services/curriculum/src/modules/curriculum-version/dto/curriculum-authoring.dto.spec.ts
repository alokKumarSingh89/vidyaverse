import { plainToInstance } from 'class-transformer';

import { validate } from 'class-validator';

import { describe, expect, it } from 'vitest';

import {
  CreateCurriculumDto,
  CreateCurriculumVersionDto,
  CreateCurriculumUnitDto,
  CreateLearningConceptDto,
  CreateLearningObjectiveDto,
} from './curriculum-authoring.dto.js';

const courseId = '11111111-1111-4111-8111-111111111111';

const content = {
  code: 'GEOMETRY',
  title: 'Geometry',
  sortOrder: 1,
};

describe('Curriculum authoring DTOs', () => {
  it('accepts valid curriculum input', async () => {
    const dto = plainToInstance(CreateCurriculumDto, {
      programCourseId: courseId,
      code: 'MATH_VISUAL',
      name: 'Visual Mathematics',
    });

    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects invalid course identifiers', async () => {
    const dto = plainToInstance(CreateCurriculumDto, {
      programCourseId: 'invalid',
      code: 'MATH_VISUAL',
      name: 'Visual Mathematics',
    });

    expect(await validate(dto)).not.toHaveLength(0);
  });

  it('rejects empty curriculum names', async () => {
    const dto = plainToInstance(CreateCurriculumDto, {
      programCourseId: courseId,
      code: 'MATH_VISUAL',
      name: '   ',
    });

    expect(await validate(dto)).not.toHaveLength(0);
  });

  it('rejects unsupported curriculum codes', async () => {
    const dto = plainToInstance(CreateCurriculumDto, {
      programCourseId: courseId,
      code: 'invalid code',
      name: 'Mathematics',
    });

    expect(await validate(dto)).not.toHaveLength(0);
  });

  it('accepts a draft version request', async () => {
    const dto = plainToInstance(CreateCurriculumVersionDto, {
      title: 'Mathematics Version 1',
      defaultLocale: 'en-IN',
    });

    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects client-supplied publication status', async () => {
    const dto = plainToInstance(CreateCurriculumVersionDto, {
      title: 'Mathematics',
      status: 'PUBLISHED',
    });

    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });

    expect(errors).not.toHaveLength(0);
  });

  it('accepts a valid learning unit', async () => {
    const dto = plainToInstance(CreateCurriculumUnitDto, {
      ...content,
      type: 'CHAPTER',
    });

    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects an unsupported learning unit type', async () => {
    const dto = plainToInstance(CreateCurriculumUnitDto, {
      ...content,
      type: 'INVALID',
    });

    expect(await validate(dto)).not.toHaveLength(0);
  });

  it('rejects negative sort order', async () => {
    const dto = plainToInstance(CreateCurriculumUnitDto, {
      ...content,
      sortOrder: -1,
      type: 'CHAPTER',
    });

    expect(await validate(dto)).not.toHaveLength(0);
  });

  it('accepts an interactive learning concept', async () => {
    const dto = plainToInstance(CreateLearningConceptDto, {
      ...content,
      curriculumUnitId: courseId,
      type: 'INTERACTIVE',
      difficulty: 'BEGINNER',
    });

    expect(await validate(dto)).toHaveLength(0);
  });

  it('rejects an invalid concept difficulty', async () => {
    const dto = plainToInstance(CreateLearningConceptDto, {
      ...content,
      curriculumUnitId: courseId,
      type: 'INTERACTIVE',
      difficulty: 'UNKNOWN',
    });

    expect(await validate(dto)).not.toHaveLength(0);
  });

  it('accepts an application learning objective', async () => {
    const dto = plainToInstance(CreateLearningObjectiveDto, {
      ...content,
      type: 'APPLICATION',
    });

    expect(await validate(dto)).toHaveLength(0);
  });
});
