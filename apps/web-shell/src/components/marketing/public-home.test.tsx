import { render, screen, fireEvent, within } from '@testing-library/react';

import { describe, it, expect } from 'vitest';

import { PublicHome } from './public-home';
import { mockCatalogProvider } from '@/lib/public/mock-catalog';

describe('public homepage', () => {
  function mount() {
    return render(<PublicHome catalog={mockCatalogProvider.getCatalog()} />);
  }

  function showcase() {
    return within(
      screen.getByRole('region', {
        name: 'Interactive learning experiences',
      }),
    );
  }

  it('renders the product heading', () => {
    mount();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Understand it.');
  });

  it('renders the cube demonstration by default', () => {
    mount();

    expect(
      showcase().getByRole('heading', {
        name: 'Explore a cube',
      }),
    ).toBeVisible();
  });

  it('switches to geometry and back using carousel navigation', () => {
    mount();

    fireEvent.click(
      showcase().getByRole('button', {
        name: 'Next demo',
      }),
    );

    expect(
      showcase().getByRole('button', {
        name: 'Geometry',
      }),
    ).toHaveAttribute('aria-pressed', 'true');

    expect(
      showcase().queryByRole('heading', {
        name: 'Explore a cube',
      }),
    ).not.toBeInTheDocument();

    fireEvent.click(
      showcase().getByRole('button', {
        name: 'Previous demo',
      }),
    );

    expect(
      showcase().getByRole('heading', {
        name: 'Explore a cube',
      }),
    ).toBeVisible();
  });

  it('keeps inactive demonstrations mounted and inaccessible', () => {
    const { container } = mount();

    const panels = container.querySelectorAll('.vv-hero-demo-panel');

    expect(panels).toHaveLength(2);

    expect(panels[0]).toHaveAttribute('aria-hidden', 'false');

    expect(panels[1]).toHaveAttribute('aria-hidden', 'true');

    expect(panels[1]).toHaveAttribute('inert');

    fireEvent.click(
      showcase().getByRole('button', {
        name: 'Geometry',
      }),
    );

    expect(panels[0]).toHaveAttribute('aria-hidden', 'true');

    expect(panels[0]).toHaveAttribute('inert');

    expect(panels[1]).toHaveAttribute('aria-hidden', 'false');

    expect(panels[1]).not.toHaveAttribute('inert');
  });

  it('preserves geometry values when switching demonstrations', () => {
    mount();

    fireEvent.click(
      showcase().getByRole('button', {
        name: 'Geometry',
      }),
    );

    fireEvent.change(
      showcase().getByRole('slider', {
        name: 'Base',
      }),
      {
        target: { value: '10' },
      },
    );

    fireEvent.click(
      showcase().getByRole('button', {
        name: '3D shapes',
      }),
    );

    fireEvent.click(
      showcase().getByRole('button', {
        name: 'Geometry',
      }),
    );

    expect(
      showcase().getByRole('slider', {
        name: 'Base',
      }),
    ).toHaveValue('10');

    expect(showcase().getByText('25 cm²')).toBeVisible();
  });

  it('supports direct demonstration selection', () => {
    mount();

    const geometry = showcase().getByRole('button', {
      name: 'Geometry',
    });

    fireEvent.click(geometry);

    expect(geometry).toHaveAttribute('aria-pressed', 'true');

    const cube = showcase().getByRole('button', {
      name: '3D shapes',
    });

    fireEvent.click(cube);

    expect(cube).toHaveAttribute('aria-pressed', 'true');

    expect(
      showcase().getByRole('heading', {
        name: 'Explore a cube',
      }),
    ).toBeVisible();
  });

  it('supports cube rotation, zoom and reset', () => {
    mount();

    const rotation = showcase().getByRole('slider', { name: /Rotation/ });

    const zoom = showcase().getByRole('slider', { name: /Zoom/ });

    fireEvent.change(rotation, {
      target: { value: '180' },
    });

    fireEvent.change(zoom, {
      target: { value: '1.5' },
    });

    expect(rotation).toHaveValue('180');
    expect(zoom).toHaveValue('1.5');

    fireEvent.click(
      showcase().getByRole('button', {
        name: 'Reset',
      }),
    );

    expect(rotation).toHaveValue('25');
    expect(zoom).toHaveValue('1');
  });

  it('preserves cube controls when switching demonstrations', () => {
    mount();

    fireEvent.change(
      showcase().getByRole('slider', {
        name: /Rotation/,
      }),
      {
        target: { value: '120' },
      },
    );

    fireEvent.click(
      showcase().getByRole('button', {
        name: 'Next demo',
      }),
    );

    fireEvent.click(
      showcase().getByRole('button', {
        name: 'Next demo',
      }),
    );

    expect(
      showcase().getByRole('slider', {
        name: /Rotation/,
      }),
    ).toHaveValue('120');
  });

  it('switches public content to Hindi', () => {
    mount();

    fireEvent.change(
      screen.getByRole('combobox', {
        name: 'Language',
      }),
      {
        target: { value: 'hi' },
      },
    );

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('समझें।');

    expect(
      screen.getByRole('heading', {
        name: 'घन को घुमाएँ',
      }),
    ).toBeVisible();
  });

  it('preserves the registration entry point', () => {
    mount();

    expect(
      screen.getByRole('link', {
        name: 'Register',
      }),
    ).toHaveAttribute('href', '/register');
  });

  it('clearly labels the scripted AI preview', () => {
    mount();

    expect(screen.getByText('Scripted preview · not live AI')).toBeVisible();
  });

  it('supports sample practice', () => {
    mount();

    fireEvent.click(
      screen.getByRole('tab', {
        name: 'Practice',
      }),
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: '24',
      }),
    );

    expect(screen.getByText('Correct!')).toBeVisible();
  });

  it('renders the FAQ disclosure', () => {
    mount();

    const question = screen.getByText('Is AI live?');
    const details = question.closest('details');

    expect(details).not.toHaveAttribute('open');

    fireEvent.click(question);

    expect(details).toHaveAttribute('open');
  });

  it('launches geometry from its laboratory card', () => {
    mount();

    fireEvent.click(
      screen.getByRole('link', {
        name: 'Launch Geometry laboratory demo',
      }),
    );

    expect(
      showcase().getByRole('heading', {
        name: 'Area of a triangle',
      }),
    ).toBeVisible();

    expect(showcase().getByRole('button', { name: 'Geometry' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('launches the cube from its laboratory card', () => {
    mount();

    fireEvent.click(showcase().getByRole('button', { name: 'Geometry' }));

    fireEvent.click(
      screen.getByRole('link', {
        name: 'Launch 3D shapes demo',
      }),
    );

    expect(
      showcase().getByRole('heading', {
        name: 'Explore a cube',
      }),
    ).toBeVisible();
  });

  it('preserves cube state when launching laboratory cards', () => {
    mount();

    fireEvent.change(showcase().getByRole('slider', { name: /Rotation/ }), {
      target: { value: '180' },
    });

    fireEvent.click(
      screen.getByRole('link', {
        name: 'Launch Geometry laboratory demo',
      }),
    );

    fireEvent.click(
      screen.getByRole('link', {
        name: 'Launch 3D shapes demo',
      }),
    );

    expect(showcase().getByRole('slider', { name: /Rotation/ })).toHaveValue('180');
  });

  it('renders future laboratories without launch actions', () => {
    mount();

    const labs = within(
      screen.getByRole('region', {
        name: 'Interactive laboratories',
      }),
    );

    expect(labs.getAllByText('Future experience')).toHaveLength(2);

    expect(labs.queryByRole('link', { name: /Solar system/i })).not.toBeInTheDocument();

    expect(labs.queryByRole('link', { name: /Human anatomy/i })).not.toBeInTheDocument();
  });

  it('renders preview images for every laboratory', () => {
    mount();

    const labs = screen.getByRole('region', {
      name: 'Interactive laboratories',
    });

    expect(within(labs).getAllByRole('img')).toHaveLength(4);
    for (const name of ['Geometry laboratory', '3D shapes', 'Solar system', 'Human anatomy']) {
      expect(within(labs).getByRole('img', { name })).toHaveClass('vv-lab-image');
    }
    expect(within(labs).queryByRole('heading', { name: /^Discover$/ })).not.toBeInTheDocument();

    expect(labs.querySelectorAll('.vv-lab-card')).toHaveLength(4);
  });

  it('localizes laboratory content and launch actions', () => {
    mount();

    fireEvent.change(screen.getByRole('combobox', { name: 'Language' }), {
      target: { value: 'hi' },
    });

    const labs = within(screen.getByRole('region', { name: 'प्रयोगशालाएँ' }));

    expect(labs.getByRole('heading', { name: 'ज्यामिति प्रयोगशाला' })).toBeVisible();

    expect(
      labs.getByRole('link', {
        name: 'ज्यामिति प्रयोगशाला का डेमो देखें',
      }),
    ).toHaveAttribute('href', '#hero-demo');
  });
});
