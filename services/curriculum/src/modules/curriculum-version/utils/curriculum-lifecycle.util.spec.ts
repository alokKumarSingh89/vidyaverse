import { ConflictException } from '@nestjs/common';

import { describe, expect, it } from 'vitest';

import { CurriculumStatus } from '../../../generated/prisma/enums.js';

import {
  assertCurriculumEditable,
  assertCurriculumTransition,
} from './curriculum-lifecycle.util.js';

describe('Curriculum lifecycle policy', () => {
  const allowed: [CurriculumStatus, CurriculumStatus][] = [
    ['DRAFT', 'IN_REVIEW'],
    ['DRAFT', 'ARCHIVED'],
    ['IN_REVIEW', 'CHANGES_REQUESTED'],
    ['IN_REVIEW', 'APPROVED'],
    ['CHANGES_REQUESTED', 'DRAFT'],
    ['CHANGES_REQUESTED', 'ARCHIVED'],
    ['APPROVED', 'PUBLISHED'],
    ['APPROVED', 'CHANGES_REQUESTED'],
    ['PUBLISHED', 'ARCHIVED'],
  ];

  const transitions = Object.values(CurriculumStatus).flatMap((current) =>
    Object.values(CurriculumStatus).map((next) => ({
      current,
      next,
      allowed: allowed.some(([from, to]) => from === current && to === next),
    })),
  );

  it.each(transitions)('$current -> $next (allowed: $allowed)', ({ current, next, allowed }) => {
    const transition = () => assertCurriculumTransition(current, next);

    if (allowed) {
      expect(transition).not.toThrow();
    } else {
      expect(transition).toThrow(ConflictException);
    }
  });

  it.each(Object.values(CurriculumStatus))('enforces editing policy for %s', (status) => {
    const edit = () => assertCurriculumEditable(status);

    if (status === CurriculumStatus.DRAFT) {
      expect(edit).not.toThrow();
    } else {
      expect(edit).toThrow(ConflictException);
    }
  });
});
