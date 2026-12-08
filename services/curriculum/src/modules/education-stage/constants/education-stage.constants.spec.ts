import { describe, expect, it } from 'vitest';

import { EDUCATION_STAGE, EDUCATION_STAGE_CATALOG } from './education-stage.constants.js';

import { ACADEMIC_PROGRAM_TYPE } from '../../academic-program/constants/academic-program.constants.js';

import { ACADEMIC_LEVEL_TYPE } from '../../academic-level/constants/academic-level.constants.js';

import { ACADEMIC_TERM_TYPE } from '../../academic-term/constants/academic-term.constants.js';

import { COURSE_REQUIREMENT_TYPE } from '../../curriculum/constants/curriculum.constants.js';

describe('VidyaVerse education scope', () => {
  it.each([
    EDUCATION_STAGE.PRE_PRIMARY,
    EDUCATION_STAGE.PRIMARY,
    EDUCATION_STAGE.MIDDLE,
    EDUCATION_STAGE.SECONDARY,
    EDUCATION_STAGE.SENIOR_SECONDARY,
    EDUCATION_STAGE.UNDERGRADUATE,
    EDUCATION_STAGE.POSTGRADUATE,
  ])('supports education stage %s', (code) => {
    expect(EDUCATION_STAGE_CATALOG.some((stage) => stage.code === code)).toBe(true);
  });

  it('supports early childhood education', () => {
    expect(ACADEMIC_PROGRAM_TYPE.EARLY_CHILDHOOD).toBeDefined();

    expect(ACADEMIC_LEVEL_TYPE.KINDERGARTEN).toBeDefined();
  });

  it('supports bachelor and master programs', () => {
    expect(ACADEMIC_PROGRAM_TYPE.BACHELOR).toBeDefined();

    expect(ACADEMIC_PROGRAM_TYPE.MASTER).toBeDefined();
  });

  it('supports integrated degree programs', () => {
    expect(ACADEMIC_PROGRAM_TYPE.INTEGRATED_DEGREE).toBeDefined();
  });

  it('supports annual and semester education', () => {
    expect(ACADEMIC_TERM_TYPE.ANNUAL).toBeDefined();

    expect(ACADEMIC_TERM_TYPE.SEMESTER).toBeDefined();
  });

  it('supports postgraduate research requirements', () => {
    expect(COURSE_REQUIREMENT_TYPE.THESIS).toBeDefined();

    expect(COURSE_REQUIREMENT_TYPE.DISSERTATION).toBeDefined();
  });

  it('supports elective courses and laboratories', () => {
    expect(COURSE_REQUIREMENT_TYPE.ELECTIVE).toBeDefined();

    expect(COURSE_REQUIREMENT_TYPE.LABORATORY).toBeDefined();
  });

  it('has unique education stage codes', () => {
    const codes = EDUCATION_STAGE_CATALOG.map((stage) => stage.code);

    expect(new Set(codes).size).toBe(codes.length);
  });

  it('has unique education stage ordering', () => {
    const orders = EDUCATION_STAGE_CATALOG.map((stage) => stage.sortOrder);

    expect(new Set(orders).size).toBe(orders.length);
  });
});
