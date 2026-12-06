import { fireEvent, render, screen } from '@testing-library/react';

import { describe, expect, it } from 'vitest';

import { GeometryPreview } from './geometry-preview';

describe('GeometryPreview', () => {
  it('displays the initial area', () => {
    render(<GeometryPreview />);

    expect(screen.getByText('20 cm²')).toBeInTheDocument();
  });

  it('recalculates the area when base changes', () => {
    render(<GeometryPreview />);

    fireEvent.change(screen.getByRole('slider', { name: 'Base' }), {
      target: { value: '10' },
    });

    expect(screen.getByText('25 cm²')).toBeInTheDocument();
  });

  it('recalculates the area when height changes', () => {
    render(<GeometryPreview />);

    fireEvent.change(screen.getByRole('slider', { name: 'Height' }), {
      target: { value: '6' },
    });

    expect(screen.getByText('24 cm²')).toBeInTheDocument();
  });

  it('resets the experiment to its initial values', () => {
    render(<GeometryPreview />);

    fireEvent.change(screen.getByRole('slider', { name: 'Base' }), {
      target: { value: '12' },
    });

    expect(screen.getByText('30 cm²')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Reset experiment',
      }),
    );

    expect(screen.getByText('20 cm²')).toBeInTheDocument();
  });
});
