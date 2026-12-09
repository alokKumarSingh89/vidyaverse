import 'reflect-metadata';

import { describe, expect, it } from 'vitest';

import { ProgramCourseQueryDto } from '../dto/program-course-query.dto.js';

import { buildProgramCourseFilter } from './program-course-filter.util.js';

function query(overrides: Partial<ProgramCourseQueryDto> = {}): ProgramCourseQueryDto {
  return Object.assign(new ProgramCourseQueryDto(), overrides);
}

describe('buildProgramCourseFilter', () => {
  it('only returns active program courses', () => {
    expect(buildProgramCourseFilter(query())).toMatchObject({
      status: 'ACTIVE',
    });
  });

  it('excludes inactive academic hierarchy records', () => {
    expect(buildProgramCourseFilter(query())).toMatchObject({
      academicTerm: {
        status: 'ACTIVE',
        academicLevel: {
          status: 'ACTIVE',
          academicProgram: {
            status: 'ACTIVE',
            educationStage: {
              status: 'ACTIVE',
            },
            academicAuthority: {
              status: 'ACTIVE',
              educationSystem: {
                status: 'ACTIVE',
              },
            },
          },
        },
      },
    });
  });

  it('excludes inactive subjects', () => {
    expect(buildProgramCourseFilter(query())).toMatchObject({
      subject: {
        status: 'ACTIVE',
        academicAuthority: {
          status: 'ACTIVE',
          educationSystem: {
            status: 'ACTIVE',
          },
        },
      },
    });
  });

  it('allows courses without a specialization', () => {
    expect(buildProgramCourseFilter(query()).AND).toContainEqual({
      OR: [{ academicSpecializationId: null }, { academicSpecialization: { status: 'ACTIVE' } }],
    });
  });

  it('filters by academic program and term', () => {
    expect(
      buildProgramCourseFilter(
        query({
          academicProgramId: 'program-id',
          academicTermId: 'term-id',
        }),
      ),
    ).toMatchObject({
      academicProgramId: 'program-id',
      academicTermId: 'term-id',
    });
  });

  it('filters by academic level', () => {
    expect(buildProgramCourseFilter(query({ academicLevelId: 'level-id' }))).toMatchObject({
      academicTerm: {
        academicLevelId: 'level-id',
      },
    });
  });

  it('filters by education system and authority', () => {
    expect(
      buildProgramCourseFilter(
        query({
          educationSystemId: 'system-id',
          academicAuthorityId: 'authority-id',
        }),
      ),
    ).toMatchObject({
      academicTerm: {
        academicLevel: {
          academicProgram: {
            academicAuthorityId: 'authority-id',
            academicAuthority: {
              educationSystemId: 'system-id',
            },
          },
        },
      },
    });
  });

  it('searches course codes and subject names', () => {
    expect(buildProgramCourseFilter(query({ search: ' Mathematics ' })).AND).toContainEqual({
      OR: [
        {
          code: {
            contains: 'Mathematics',
            mode: 'insensitive',
          },
        },
        {
          subject: {
            name: {
              contains: 'Mathematics',
              mode: 'insensitive',
            },
          },
        },
      ],
    });
  });

  it('ignores whitespace-only search', () => {
    expect(buildProgramCourseFilter(query({ search: '   ' }))).toEqual(
      buildProgramCourseFilter(query()),
    );
  });

  it('does not add unspecified program filters', () => {
    const filter = buildProgramCourseFilter(query());

    expect(filter).not.toHaveProperty('academicProgramId');
    expect(filter).not.toHaveProperty('academicTermId');
  });
});
