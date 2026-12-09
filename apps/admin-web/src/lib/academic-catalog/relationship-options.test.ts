import { describe, expect, it } from 'vitest';

import { getContextualRelationOptions, updateContextualFormValues } from './relationship-options';

const options = {
  academicTermId: [
    {
      value: 'term-1',
      label: 'CBSE Class 6',
      academicProgramId: 'program-1',
      academicAuthorityId: 'authority-1',
    },
    {
      value: 'term-2',
      label: 'B.Tech Semester 1',
      academicProgramId: 'program-2',
      academicAuthorityId: 'authority-2',
    },
    {
      value: 'term-3',
      label: 'Missing metadata',
    },
  ],

  subjectId: [
    {
      value: 'subject-1',
      label: 'Mathematics',
      academicAuthorityId: 'authority-1',
    },
    {
      value: 'subject-2',
      label: 'Engineering Mathematics',
      academicAuthorityId: 'authority-2',
    },
    {
      value: 'subject-3',
      label: 'Unknown authority',
    },
  ],

  academicSpecializationId: [
    {
      value: 'specialization-1',
      label: 'Computer Science',
      academicProgramId: 'program-2',
    },
    {
      value: 'specialization-2',
      label: 'Finance',
      academicProgramId: 'program-3',
    },
  ],
};

describe('Academic catalog contextual relationships', () => {
  it('returns no subjects before selecting a term', () => {
    expect(
      getContextualRelationOptions('program-courses', 'subjectId', {}, options, false),
    ).toEqual([]);
  });

  it('returns no specializations before selecting a term', () => {
    expect(
      getContextualRelationOptions(
        'program-courses',
        'academicSpecializationId',
        {},
        options,
        false,
      ),
    ).toEqual([]);
  });

  it('filters subjects by academic authority', () => {
    expect(
      getContextualRelationOptions(
        'program-courses',
        'subjectId',
        { academicTermId: 'term-1' },
        options,
        false,
      ).map((option) => option.value),
    ).toEqual(['subject-1']);
  });

  it('filters subjects for another authority', () => {
    expect(
      getContextualRelationOptions(
        'program-courses',
        'subjectId',
        { academicTermId: 'term-2' },
        options,
        false,
      ).map((option) => option.value),
    ).toEqual(['subject-2']);
  });

  it('filters specializations by academic program', () => {
    expect(
      getContextualRelationOptions(
        'program-courses',
        'academicSpecializationId',
        { academicTermId: 'term-2' },
        options,
        false,
      ).map((option) => option.value),
    ).toEqual(['specialization-1']);
  });

  it('allows a program without specializations', () => {
    expect(
      getContextualRelationOptions(
        'program-courses',
        'academicSpecializationId',
        { academicTermId: 'term-1' },
        options,
        false,
      ),
    ).toEqual([]);
  });

  it('rejects an unknown term identifier', () => {
    expect(
      getContextualRelationOptions(
        'program-courses',
        'subjectId',
        { academicTermId: 'unknown' },
        options,
        false,
      ),
    ).toEqual([]);
  });

  it('fails closed when authority metadata is missing', () => {
    expect(
      getContextualRelationOptions(
        'program-courses',
        'subjectId',
        { academicTermId: 'term-3' },
        options,
        false,
      ),
    ).toEqual([]);
  });

  it('fails closed when program metadata is missing', () => {
    expect(
      getContextualRelationOptions(
        'program-courses',
        'academicSpecializationId',
        { academicTermId: 'term-3' },
        options,
        false,
      ),
    ).toEqual([]);
  });

  it('preserves immutable options during editing', () => {
    expect(getContextualRelationOptions('program-courses', 'subjectId', {}, options, true)).toEqual(
      options.subjectId,
    );
  });

  it('does not filter the academic term options', () => {
    expect(
      getContextualRelationOptions('program-courses', 'academicTermId', {}, options, false),
    ).toEqual(options.academicTermId);
  });

  it('does not change unrelated resource behavior', () => {
    expect(getContextualRelationOptions('subjects', 'subjectId', {}, options, false)).toEqual(
      options.subjectId,
    );
  });

  it('clears dependent selections when the term changes', () => {
    expect(
      updateContextualFormValues(
        'program-courses',
        {
          academicTermId: 'term-1',
          subjectId: 'subject-1',
          academicSpecializationId: 'specialization-1',
          code: 'MATH101',
        },
        'academicTermId',
        'term-2',
      ),
    ).toEqual({
      academicTermId: 'term-2',
      subjectId: '',
      academicSpecializationId: '',
      code: 'MATH101',
    });
  });

  it('preserves dependent selections when the term is unchanged', () => {
    expect(
      updateContextualFormValues(
        'program-courses',
        {
          academicTermId: 'term-1',
          subjectId: 'subject-1',
        },
        'academicTermId',
        'term-1',
      ),
    ).toEqual({
      academicTermId: 'term-1',
      subjectId: 'subject-1',
    });
  });

  it('preserves relationships when another field changes', () => {
    expect(
      updateContextualFormValues(
        'program-courses',
        {
          academicTermId: 'term-1',
          subjectId: 'subject-1',
        },
        'code',
        'MATH102',
      ),
    ).toEqual({
      academicTermId: 'term-1',
      subjectId: 'subject-1',
      code: 'MATH102',
    });
  });
});
