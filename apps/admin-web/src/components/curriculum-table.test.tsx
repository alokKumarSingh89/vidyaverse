import { describe, expect, it } from 'vitest';

import { render, screen } from '@testing-library/react';

import { CurriculumTable } from './curriculum-table';

describe('CurriculumTable', () => {
  it('renders an empty state', () => {
    render(<CurriculumTable items={[]} />);

    expect(screen.getByText('No curricula found')).toBeInTheDocument();
  });

  it('renders real curriculum data', () => {
    render(
      <CurriculumTable
        items={[
          {
            id: 'curriculum-1',
            name: 'Grade 6 Mathematics',
            code: 'CBSE-MATH-6',
            status: 'ACTIVE',
          },
        ]}
      />,
    );

    expect(screen.getByRole('table')).toBeInTheDocument();

    expect(screen.getByText('Grade 6 Mathematics')).toBeInTheDocument();

    expect(screen.getByText('CBSE-MATH-6')).toBeInTheDocument();

    expect(screen.getByText('ACTIVE')).toBeInTheDocument();
  });
});

describe('Curriculum navigation', () => {
  it('links to the curriculum version explorer', () => {
    render(
      <CurriculumTable
        items={[
          {
            id: 'curriculum-1',
            name: 'Grade 6 Mathematics',
            code: 'CBSE-MATH-6',
            status: 'ACTIVE',
          },
        ]}
      />,
    );

    expect(
      screen.getByRole('link', {
        name: 'Grade 6 Mathematics',
      }),
    ).toHaveAttribute('href', '/curricula/curriculum-1/versions');
  });
});
