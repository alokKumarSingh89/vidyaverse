import { render, screen, fireEvent } from '@testing-library/react';

import { describe, it, expect } from 'vitest';

import { PublicHome } from './public-home';
import { mockCatalogProvider } from '@/lib/public/mock-catalog';

describe('public homepage', () => {
  function mount() {
    return render(<PublicHome catalog={mockCatalogProvider.getCatalog()} />);
  }

  it('renders the product heading', () => {
    mount();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Experience learning.');
  });

  it('switches to the cube demonstration', () => {
    mount();

    fireEvent.click(screen.getByRole('button', { name: 'Next demo' }));

    expect(screen.getByRole('heading', { name: 'Explore a cube' })).toBeVisible();
  });

  it('switches public content to Hindi', () => {
    mount();

    fireEvent.change(screen.getByRole('combobox', { name: 'Language' }), {
      target: { value: 'hi' },
    });

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('सीखने का अनुभव करें।');
  });

  it('preserves the registration entry point', () => {
    mount();

    expect(screen.getByRole('link', { name: 'Register' })).toHaveAttribute('href', '/register');
  });

  it('clearly labels the scripted AI preview', () => {
    mount();

    expect(screen.getByText('Scripted preview · not live AI')).toBeVisible();
  });

  it('supports sample practice', () => {
    mount();

    fireEvent.click(screen.getByRole('tab', { name: 'Practice' }));

    fireEvent.click(screen.getByRole('button', { name: '24' }));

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
});
