import {
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';

import { describe, expect, it } from 'vitest';

import { LearningMethodology } from './learning-methodology';

describe('interactive learning methodology', () => {
  function mount(locale: 'en' | 'hi' = 'en') {
    render(<LearningMethodology locale={locale} />);

    return within(
      screen.getByRole('region', {
        name: locale === 'hi'
          ? 'करके सीखें।'
          : 'Learning by doing.',
      }),
    );
  }

  function mount2D() {
    const studio = mount();

    fireEvent.click(
      studio.getByRole('button', { name: '2D' }),
    );

    return studio;
  }

  it('selects the solar system and 3D mode by default', () => {
    const studio = mount();

    expect(
      studio.getByRole('button', {
        name: /Solar system/,
      }),
    ).toHaveAttribute('aria-pressed', 'true');

    expect(
      studio.getByRole('button', { name: '3D' }),
    ).toHaveAttribute('aria-pressed', 'true');

    expect(
      studio.getByRole('group', {
        name: 'Camera controls',
      }),
    ).toBeVisible();

    expect(
      studio.getByRole('button', {
        name: 'Rotate left',
      }),
    ).toBeVisible();

    expect(
      studio.getByRole('button', {
        name: 'Zoom in',
      }),
    ).toBeVisible();
  });

  it('renders all eight planets in the 2D solar system', () => {
    const studio = mount2D();

    expect(
      studio.getByRole('button', { name: '2D' }),
    ).toHaveAttribute('aria-pressed', 'true');

    const model = studio.getByRole('img', {
      name: 'Solar system model',
    });

    expect(model).toBeVisible();

    expect(
      within(model).getAllByTestId(
        'exploration-planet',
      ),
    ).toHaveLength(8);
  });

  it('switches to the molecular model', () => {
    const studio = mount();

    fireEvent.click(
      studio.getByRole('button', {
        name: /Water molecule/,
      }),
    );

    fireEvent.click(
      studio.getByRole('button', { name: '2D' }),
    );

    const model = studio.getByRole('img', {
      name: 'Water molecule model',
    });

    expect(model).toBeVisible();

    expect(
      within(model).getByText('O'),
    ).toBeVisible();

    expect(
      within(model).getAllByText('H'),
    ).toHaveLength(2);

    expect(
      studio.getByText('104.5°'),
    ).toBeVisible();
  });

  it('switches to the mechanical model', () => {
    const studio = mount();

    fireEvent.click(
      studio.getByRole('button', {
        name: /Mechanical gears/,
      }),
    );

    fireEvent.click(
      studio.getByRole('button', { name: '2D' }),
    );

    const model = studio.getByRole('img', {
      name: 'Mechanical gears model',
    });

    expect(model).toBeVisible();

    expect(
      within(model).getByText('Driver gear'),
    ).toBeVisible();

    expect(
      within(model).getByText('Driven gear'),
    ).toBeVisible();
  });

  it('updates the model rotation', () => {
    const studio = mount2D();

    const rotation = studio.getByRole('slider', {
      name: /Model rotation/,
    });

    const planet = studio.getAllByTestId(
      'exploration-planet',
    )[0];

    const before = planet?.getAttribute('cx');

    fireEvent.change(rotation, {
      target: { value: '180' },
    });

    expect(rotation).toHaveValue('180');

    expect(
      studio.getAllByTestId(
        'exploration-planet',
      )[0]?.getAttribute('cx'),
    ).not.toBe(before);
  });

  it('updates the model zoom', () => {
    const studio = mount2D();

    fireEvent.change(
      studio.getByRole('slider', {
        name: /Model zoom/,
      }),
      {
        target: { value: '125' },
      },
    );

    expect(
      studio.getByTestId('exploration-model'),
    ).toHaveAttribute(
      'transform',
      'translate(300 170) scale(1.25)',
    );
  });

  it('toggles object labels inside the model', () => {
    const studio = mount2D();

    const model = within(
      studio.getByRole('img', {
        name: 'Solar system model',
      }),
    );

    expect(
      model.getByText('Earth'),
    ).toBeVisible();

    fireEvent.click(
      studio.getByRole('checkbox', {
        name: 'Object labels',
      }),
    );

    expect(
      model.queryByText('Earth'),
    ).not.toBeInTheDocument();

    fireEvent.click(
      studio.getByRole('checkbox', {
        name: 'Object labels',
      }),
    );

    expect(
      model.getByText('Earth'),
    ).toBeVisible();
  });

  it('resets the active 2D model controls', () => {
    const studio = mount2D();

    const rotation = studio.getByRole('slider', {
      name: /Model rotation/,
    });

    const zoom = studio.getByRole('slider', {
      name: /Model zoom/,
    });

    const labels = studio.getByRole('checkbox', {
      name: 'Object labels',
    });

    fireEvent.change(rotation, {
      target: { value: '270' },
    });

    fireEvent.change(zoom, {
      target: { value: '75' },
    });

    fireEvent.click(labels);

    fireEvent.click(
      studio.getByRole('button', {
        name: 'Reset model',
      }),
    );

    expect(rotation).toHaveValue('30');
    expect(zoom).toHaveValue('100');
    expect(labels).toBeChecked();
  });

  it('preserves independent 2D experience state', () => {
    const studio = mount2D();

    fireEvent.change(
      studio.getByRole('slider', {
        name: /Model rotation/,
      }),
      {
        target: { value: '210' },
      },
    );

    fireEvent.click(
      studio.getByRole('button', {
        name: /Water molecule/,
      }),
    );

    fireEvent.click(
      studio.getByRole('button', { name: '2D' }),
    );

    expect(
      studio.getByRole('slider', {
        name: /Model rotation/,
      }),
    ).toHaveValue('30');

    fireEvent.click(
      studio.getByRole('button', {
        name: /Solar system/,
      }),
    );

    fireEvent.click(
      studio.getByRole('button', { name: '2D' }),
    );

    expect(
      studio.getByRole('slider', {
        name: /Model rotation/,
      }),
    ).toHaveValue('210');
  });

  it('identifies the models as illustrative', () => {
    const studio = mount2D();

    expect(
      studio.getByText(
        'Simplified educational demonstrations. Sizes, distances and animation speeds are not to scale.',
      ),
    ).toBeVisible();
  });

  it('localizes the exploration studio to Hindi', () => {
    const studio = mount('hi');

    fireEvent.click(
      studio.getByRole('button', { name: '2D' }),
    );

    expect(
      studio.getByRole('img', {
        name: 'सौर मंडल का मॉडल',
      }),
    ).toBeVisible();

    expect(
      studio.getByRole('slider', {
        name: /घूर्णन/,
      }),
    ).toBeVisible();

    expect(
      studio.getByRole('button', {
        name: /जल का अणु/,
      }),
    ).toBeVisible();
  });
});
