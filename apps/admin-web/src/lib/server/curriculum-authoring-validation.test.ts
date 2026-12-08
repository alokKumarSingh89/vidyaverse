import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { AuthoringValidationError, parseAuthoringForm } from './curriculum-authoring-validation';

const id = '11111111-1111-4111-8111-111111111111';

function form(values: Record<string, string>) {
  const data = new FormData();

  for (const [key, value] of Object.entries(values)) {
    data.set(key, value);
  }

  return data;
}

describe('Curriculum authoring validation', () => {
  it('validates curriculum creation', () => {
    expect(
      parseAuthoringForm(
        'curriculum',
        form({
          programCourseId: id,
          code: 'MATH',
          name: ' Mathematics ',
        }),
      ),
    ).toMatchObject({
      programCourseId: id,
      code: 'MATH',
      name: 'Mathematics',
    });
  });

  it('rejects invalid course identifiers', () => {
    expect(() =>
      parseAuthoringForm(
        'curriculum',
        form({
          programCourseId: 'invalid',
          code: 'MATH',
          name: 'Mathematics',
        }),
      ),
    ).toThrow(AuthoringValidationError);
  });

  it('does not forward publication status', () => {
    const result = parseAuthoringForm(
      'version',
      form({
        title: 'Version 1',
        status: 'PUBLISHED',
        createdByUserId: id,
      }),
    );

    expect(result).not.toHaveProperty('status');

    expect(result).not.toHaveProperty('createdByUserId');
  });

  it('defaults the version locale', () => {
    expect(
      parseAuthoringForm(
        'version',
        form({
          title: 'Version 1',
        }),
      ),
    ).toMatchObject({
      defaultLocale: 'en',
    });
  });

  it('rejects invalid locale values', () => {
    expect(() =>
      parseAuthoringForm(
        'version',
        form({
          title: 'Version 1',
          defaultLocale: 'invalid locale',
        }),
      ),
    ).toThrow(AuthoringValidationError);
  });

  it('validates nested unit creation', () => {
    expect(
      parseAuthoringForm(
        'unit',
        form({
          code: 'TRIANGLES',
          title: 'Triangles',
          type: 'TOPIC',
          parentUnitId: id,
          sortOrder: '1',
          estimatedMinutes: '20',
        }),
      ),
    ).toMatchObject({
      parentUnitId: id,
      sortOrder: 1,
      estimatedMinutes: 20,
    });
  });

  it('rejects invalid unit types', () => {
    expect(() =>
      parseAuthoringForm(
        'unit',
        form({
          code: 'TRIANGLES',
          title: 'Triangles',
          type: 'INVALID',
          sortOrder: '1',
        }),
      ),
    ).toThrow(AuthoringValidationError);
  });

  it.each(['-1', '1.5', 'NaN', '100001'])('rejects invalid sort order %s', (sortOrder) => {
    expect(() =>
      parseAuthoringForm(
        'unit',
        form({
          code: 'TRIANGLES',
          title: 'Triangles',
          type: 'TOPIC',
          sortOrder,
        }),
      ),
    ).toThrow(AuthoringValidationError);
  });

  it('validates interactive concepts', () => {
    expect(
      parseAuthoringForm(
        'concept',
        form({
          curriculumUnitId: id,
          code: 'TRIANGLES',
          title: 'Triangles',
          type: 'INTERACTIVE',
          difficulty: 'BEGINNER',
          sortOrder: '1',
        }),
      ),
    ).toMatchObject({
      curriculumUnitId: id,
      type: 'INTERACTIVE',
      difficulty: 'BEGINNER',
    });
  });

  it('rejects invalid concept difficulty', () => {
    expect(() =>
      parseAuthoringForm(
        'concept',
        form({
          curriculumUnitId: id,
          code: 'TRIANGLES',
          title: 'Triangles',
          type: 'INTERACTIVE',
          difficulty: 'UNKNOWN',
          sortOrder: '1',
        }),
      ),
    ).toThrow(AuthoringValidationError);
  });

  it('validates learning objectives', () => {
    expect(
      parseAuthoringForm(
        'objective',
        form({
          code: 'CALCULATE_ANGLE',
          title: 'Calculate an angle',
          type: 'APPLICATION',
          sortOrder: '1',
        }),
      ),
    ).toMatchObject({
      type: 'APPLICATION',
      sortOrder: 1,
    });
  });
});
