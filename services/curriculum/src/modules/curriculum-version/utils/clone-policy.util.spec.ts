import { ConflictException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { CurriculumStatus } from '../../../generated/prisma/enums.js';

import { assertCurriculumCloneable, calculateNextVersion } from './clone-policy.util.js';

describe('Curriculum clone policy', () => {
  it.each([CurriculumStatus.PUBLISHED, CurriculumStatus.ARCHIVED])(
    'allows cloning %s',
    (status) => {
      expect(() => assertCurriculumCloneable(status)).not.toThrow();
    },
  );

  it.each([
    CurriculumStatus.DRAFT,
    CurriculumStatus.IN_REVIEW,
    CurriculumStatus.CHANGES_REQUESTED,
    CurriculumStatus.APPROVED,
  ])('rejects cloning %s', (status) => {
    expect(() => assertCurriculumCloneable(status)).toThrow(ConflictException);
  });

  it('calculates the next version', () => {
    expect(calculateNextVersion(1)).toBe(2);
    expect(calculateNextVersion(10)).toBe(11);
  });

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 2147483647])(
    'rejects invalid version %s',
    (version) => {
      expect(() => calculateNextVersion(version)).toThrow(ConflictException);
    },
  );
});
