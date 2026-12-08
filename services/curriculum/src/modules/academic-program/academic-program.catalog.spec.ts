import { describe, expect, it } from 'vitest';

import { ACADEMIC_PROGRAM_CATALOG } from '../../../prisma/seed/academic-program.catalog.js';

import { SUBJECT_CATALOG } from '../../../prisma/seed/subject.catalog.js';

import { PROGRAM_COURSE_CATALOG } from '../../../prisma/seed/program-course.catalog.js';

describe('Academic program catalog', () => {
  it('includes LKG and UKG', () => {
    const program = ACADEMIC_PROGRAM_CATALOG.find((item) => item.code === 'EARLY_CHILDHOOD');

    expect(program?.levels.map((level) => level.code)).toEqual(['LKG', 'UKG']);
  });

  it('includes every school grade', () => {
    const levels = ACADEMIC_PROGRAM_CATALOG.flatMap((program) => program.levels).map(
      (level) => level.code,
    );

    for (let grade = 1; grade <= 12; grade++) {
      expect(levels).toContain(`CLASS_${grade}`);
    }
  });

  it.each(['BTECH', 'BSC', 'MSC', 'MTECH', 'MBA'])('supports %s programs', (code) => {
    expect(ACADEMIC_PROGRAM_CATALOG.some((program) => program.code === code)).toBe(true);
  });

  it('has unique program codes per authority', () => {
    const keys = ACADEMIC_PROGRAM_CATALOG.map(
      (program) => `${program.authorityCode}:${program.code}`,
    );

    expect(new Set(keys).size).toBe(keys.length);
  });

  it.each(ACADEMIC_PROGRAM_CATALOG)('has valid levels for $code', (program) => {
    const codes = program.levels.map((level) => level.code);

    const orders = program.levels.map((level) => level.sortOrder);

    expect(program.levels.length).toBeGreaterThan(0);

    expect(new Set(codes).size).toBe(codes.length);

    expect(new Set(orders).size).toBe(orders.length);

    expect(program.durationMonths).toBeGreaterThan(0);

    expect(program.termsPerLevel).toBeGreaterThan(0);
  });

  it('has unique subject codes', () => {
    const codes = SUBJECT_CATALOG.map((subject) => subject.code);

    expect(new Set(codes).size).toBe(codes.length);
  });

  it.each(PROGRAM_COURSE_CATALOG)('references valid catalog data for $subjectCode', (course) => {
    const program = ACADEMIC_PROGRAM_CATALOG.find(
      (item) => item.code === course.programCode && item.authorityCode === course.authorityCode,
    );

    expect(program).toBeDefined();

    const level = program?.levels.find((item) => item.code === course.levelCode);

    expect(level).toBeDefined();

    expect(SUBJECT_CATALOG.some((subject) => subject.code === course.subjectCode)).toBe(true);

    if (!program || !level) {
      throw new Error('Invalid course association');
    }

    const validTerms = Array.from({ length: program.termsPerLevel }, (_, index) =>
      program.termType === 'ANNUAL'
        ? 'ANNUAL'
        : `SEMESTER_${(level.sortOrder - 1) * program.termsPerLevel + index + 1}`,
    );

    expect(validTerms).toContain(course.termCode);
  });
});
