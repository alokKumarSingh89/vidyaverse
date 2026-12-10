import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { LearningMethodology } from './learning-methodology';

describe('learning methodology', () => {
  it('renders four ordered learning steps', () => {
    render(<LearningMethodology locale="en" />);

    const section = screen.getByRole('region', {
      name: 'A better way to learn',
    });

    const cards = within(section).getAllByRole('listitem');

    expect(cards).toHaveLength(4);

    expect(cards.map((card) => within(card).getByRole('heading').textContent)).toEqual([
      'Discover',
      'Interact',
      'Experiment',
      'Understand',
    ]);
  });

  it('renders replaceable decorative artwork', () => {
    const { container } = render(<LearningMethodology locale="en" />);

    const images = container.querySelectorAll('.vv-methodology-image');

    expect(images).toHaveLength(4);

    for (const image of images) {
      expect(image).toHaveAttribute('alt', '');
      expect(image.getAttribute('src')).toContain('/images/methodology/');
    }
  });

  it('localizes the methodology to Hindi', () => {
    render(<LearningMethodology locale="hi" />);

    expect(
      screen.getByRole('region', {
        name: 'सीखने का बेहतर तरीका',
      }),
    ).toBeVisible();

    expect(screen.getByRole('heading', { name: 'प्रयोग करें' })).toBeVisible();
  });
});
