import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ProgramCourseSelector } from './program-course-selector';

import type { ProgramCourseOption } from '@/lib/server/program-course-options';

function reference(id: string, name: string) {
  return { id, name, code: id.toUpperCase() };
}

const courses: ProgramCourseOption[] = [
  {
    value: 'course-1',
    label: 'Engineering Mathematics',
    authority: reference('university', 'University'),
    program: reference('btech', 'B.Tech'),
    level: reference('year-1', 'Year 1'),
    term: reference('semester-1', 'Semester 1'),
    subject: reference('math', 'Mathematics'),
    specialization: null,
  },
  {
    value: 'course-2',
    label: 'Data Structures',
    authority: reference('university', 'University'),
    program: reference('btech', 'B.Tech'),
    level: reference('year-2', 'Year 2'),
    term: reference('semester-3', 'Semester 3'),
    subject: reference('ds', 'Data Structures'),
    specialization: null,
  },
  {
    value: 'course-3',
    label: 'School Science',
    authority: reference('board', 'School board'),
    program: reference('school', 'Secondary School'),
    level: reference('class-9', 'Class 9'),
    term: reference('annual', 'Annual'),
    subject: reference('science', 'Science'),
    specialization: null,
  },
];

describe('ProgramCourseSelector', () => {
  it('displays all available courses initially', () => {
    render(<ProgramCourseSelector courses={courses} />);

    expect(screen.getByText('3 available courses')).toBeTruthy();
  });

  it('filters courses by authority', () => {
    render(<ProgramCourseSelector courses={courses} />);

    fireEvent.change(screen.getByLabelText('Academic authority'), { target: { value: 'board' } });

    expect(screen.getByText('1 available courses')).toBeTruthy();

    expect(
      screen.queryByRole('option', {
        name: /Engineering Mathematics/,
      }),
    ).toBeNull();
  });

  it('filters courses by academic program', () => {
    render(<ProgramCourseSelector courses={courses} />);

    fireEvent.change(screen.getByLabelText('Academic program'), { target: { value: 'btech' } });

    expect(screen.getByText('2 available courses')).toBeTruthy();
  });

  it('filters courses by academic level', () => {
    render(<ProgramCourseSelector courses={courses} />);

    fireEvent.change(screen.getByLabelText('Academic level'), { target: { value: 'year-2' } });

    expect(
      screen.queryByRole('option', {
        name: /Engineering Mathematics/,
      }),
    ).toBeNull();
  });

  it('filters courses by academic term', () => {
    render(<ProgramCourseSelector courses={courses} />);

    fireEvent.change(screen.getByLabelText('Academic term'), { target: { value: 'semester-3' } });

    expect(screen.getByText('1 available courses')).toBeTruthy();
  });

  it('clears the selected course when the program changes', () => {
    render(<ProgramCourseSelector courses={courses} />);

    const select = screen.getByLabelText(/Program course/) as HTMLSelectElement;

    fireEvent.change(select, {
      target: { value: 'course-1' },
    });

    expect(select.value).toBe('course-1');

    fireEvent.change(screen.getByLabelText('Academic program'), { target: { value: 'school' } });

    expect(select.value).toBe('');
  });

  it('submits only the selected course identifier', () => {
    render(
      <form data-testid="form">
        <ProgramCourseSelector courses={courses} />
      </form>,
    );

    fireEvent.change(screen.getByLabelText(/Program course/), { target: { value: 'course-2' } });

    const form = screen.getByTestId('form') as HTMLFormElement;

    const data = new FormData(form);

    expect(Object.fromEntries(data.entries())).toEqual({
      programCourseId: 'course-2',
    });
  });

  it('shows an empty state when no courses exist', () => {
    render(<ProgramCourseSelector courses={[]} />);

    expect(screen.getByText('No active courses match the selected academic filters.')).toBeTruthy();
  });
});
