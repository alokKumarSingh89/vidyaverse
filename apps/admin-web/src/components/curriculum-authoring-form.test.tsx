import { render, screen } from '@testing-library/react';

import { describe, expect, it, vi } from 'vitest';

import { CurriculumAuthoringForm } from './curriculum-authoring-form';

const action = vi.fn(async () => ({}));

describe('CurriculumAuthoringForm', () => {
  it('renders curriculum creation fields', () => {
    render(<CurriculumAuthoringForm kind="curriculum" action={action} cancelHref="/curricula" />);

    expect(screen.getByLabelText('Curriculum name')).toBeTruthy();

    expect(
      screen.getByRole('combobox', {
        name: 'Program course',
      }),
    ).toBeTruthy();

    expect(screen.getByLabelText('Academic authority')).toBeTruthy();
    expect(screen.getByLabelText('Academic program')).toBeTruthy();
    expect(screen.getByLabelText('Academic level')).toBeTruthy();
    expect(screen.getByLabelText('Academic term')).toBeTruthy();

    expect(
      screen.getByRole('button', {
        name: 'Create curriculum',
      }),
    ).toBeTruthy();
  });

  it('does not expose version status or numbering fields', () => {
    render(<CurriculumAuthoringForm kind="version" action={action} cancelHref="/curricula" />);

    expect(screen.getByLabelText('Default locale')).toBeTruthy();

    expect(screen.queryByLabelText('Status')).toBeNull();

    expect(screen.queryByLabelText('Version number')).toBeNull();
  });

  it('renders parent unit options', () => {
    render(
      <CurriculumAuthoringForm
        kind="unit"
        action={action}
        cancelHref="/curricula"
        units={[
          {
            value: 'unit-1',
            label: 'Geometry',
          },
        ]}
      />,
    );

    expect(screen.getByLabelText('Parent learning unit')).toBeTruthy();

    expect(
      screen.getByRole('option', {
        name: 'Geometry',
      }),
    ).toBeTruthy();
  });

  it('supports interactive concept types', () => {
    render(<CurriculumAuthoringForm kind="concept" action={action} cancelHref="/curricula" />);

    expect(
      screen.getByRole('option', {
        name: 'INTERACTIVE',
      }),
    ).toBeTruthy();

    expect(
      screen.getByRole('option', {
        name: 'SIMULATION',
      }),
    ).toBeTruthy();

    expect(screen.getByLabelText('Difficulty')).toBeTruthy();
  });

  it('renders measurable objective types', () => {
    render(<CurriculumAuthoringForm kind="objective" action={action} cancelHref="/curricula" />);

    expect(
      screen.getByRole('option', {
        name: 'APPLICATION',
      }),
    ).toBeTruthy();

    expect(
      screen.getByRole('option', {
        name: 'EVALUATION',
      }),
    ).toBeTruthy();
  });
});
