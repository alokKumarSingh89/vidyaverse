import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { LearningMethodology } from './learning-methodology';

describe('interactive learning methodology', () => {
  function mount() {
    render(<LearningMethodology locale="en" />);

    return within(
      screen.getByRole('region', {
        name: 'Learning by doing.',
      }),
    );
  }

  it('renders the solar system by default', () => {
    const studio = mount();

    expect(studio.getByRole('button', { name: /Solar system/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    expect(studio.getByRole('img', { name: 'Solar system model' })).toBeVisible();

    expect(studio.getAllByTestId('exploration-planet')).toHaveLength(8);
  });

  it('switches to the molecular model', () => {
    const studio = mount();

    fireEvent.click(studio.getByRole('button', { name: /Water molecule/ }));

    expect(studio.getByRole('img', { name: 'Water molecule model' })).toBeVisible();

    expect(studio.getByText('H₂O')).toBeVisible();
    expect(studio.getByText('104.5°')).toBeVisible();
  });

  it('switches to the mechanical model', () => {
    const studio = mount();

    fireEvent.click(studio.getByRole('button', { name: /Mechanical gears/ }));

    expect(studio.getByRole('img', { name: 'Mechanical gears model' })).toBeVisible();

    expect(studio.getByText('Driver gear')).toBeVisible();
    expect(studio.getByText('Driven gear')).toBeVisible();
  });

  it('updates the model rotation', () => {
    const studio = mount();

    const rotation = studio.getByRole('slider', {
      name: 'Model rotation',
    });

    const before = studio.getAllByTestId('exploration-planet')[0]?.getAttribute('cx');

    fireEvent.change(rotation, {
      target: { value: '180' },
    });

    expect(rotation).toHaveValue('180');

    expect(studio.getAllByTestId('exploration-planet')[0]?.getAttribute('cx')).not.toBe(before);
  });

  it('updates the model zoom', () => {
    const studio = mount();

    fireEvent.change(studio.getByRole('slider', { name: 'Model zoom' }), {
      target: { value: '125' },
    });

    expect(studio.getByTestId('exploration-model')).toHaveAttribute(
      'transform',
      'translate(300 170) scale(1.25)',
    );
  });

  it('toggles object labels', () => {
    const studio = mount();

    expect(studio.getByText('Earth')).toBeVisible();

    fireEvent.click(studio.getByRole('checkbox', { name: 'Object labels' }));

    expect(studio.queryByText('Earth')).not.toBeInTheDocument();
  });

  it('resets the active model controls', () => {
    const studio = mount();

    const rotation = studio.getByRole('slider', {
      name: 'Model rotation',
    });

    const zoom = studio.getByRole('slider', {
      name: 'Model zoom',
    });

    const labels = studio.getByRole('checkbox', {
      name: 'Object labels',
    });

    fireEvent.change(rotation, { target: { value: '270' } });
    fireEvent.change(zoom, { target: { value: '75' } });
    fireEvent.click(labels);

    fireEvent.click(studio.getByRole('button', { name: 'Reset model' }));

    expect(rotation).toHaveValue('30');
    expect(zoom).toHaveValue('100');
    expect(labels).toBeChecked();
  });

  it('preserves independent experience state', () => {
    const studio = mount();

    fireEvent.change(studio.getByRole('slider', { name: 'Model rotation' }), {
      target: { value: '210' },
    });

    fireEvent.click(studio.getByRole('button', { name: /Water molecule/ }));

    expect(studio.getByRole('slider', { name: 'Model rotation' })).toHaveValue('30');

    fireEvent.click(studio.getByRole('button', { name: /Solar system/ }));

    expect(studio.getByRole('slider', { name: 'Model rotation' })).toHaveValue('210');
  });

  it('identifies the models as illustrative', () => {
    const studio = mount();

    expect(studio.getByText('Simplified educational model')).toBeVisible();

    expect(studio.getByText(/not to scale/)).toBeVisible();
  });

  it('localizes the exploration studio to Hindi', () => {
    render(<LearningMethodology locale="hi" />);

    const studio = within(screen.getByRole('region', { name: 'करके सीखें' }));

    expect(studio.getByRole('img', { name: 'सौर मंडल का मॉडल' })).toBeVisible();

    expect(studio.getByRole('slider', { name: 'घूर्णन' })).toBeVisible();

    expect(studio.getByRole('button', { name: /जल का अणु/ })).toBeVisible();
  });
});
