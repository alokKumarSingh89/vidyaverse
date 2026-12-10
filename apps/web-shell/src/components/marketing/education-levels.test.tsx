import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { mockCatalogProvider } from '@/lib/public/mock-catalog';

import { EducationLevels } from './education-levels';

describe('education-level discovery', () => {
  const levels = mockCatalogProvider.getCatalog().levels;

  it('renders all seven education stages', () => {
    render(<EducationLevels levels={levels} locale="en" />);

    const carousel = screen.getByRole('region', {
      name: 'Education levels',
    });

    expect(within(carousel).getAllByRole('article')).toHaveLength(7);

    expect(within(carousel).getByRole('heading', { name: 'Early learning' })).toBeVisible();

    expect(within(carousel).getByRole('heading', { name: 'Master’s' })).toBeVisible();
  });

  it('renders decorative photographs for every stage', () => {
    const { container } = render(<EducationLevels levels={levels} locale="en" />);

    const artwork = container.querySelectorAll('.vv-education-photo');

    expect(artwork).toHaveLength(7);

    artwork.forEach((element) => {
      expect(element).toHaveAttribute('alt', '');
      expect(element.getAttribute('src')).toContain('education-levels');
    });
  });

  it('highlights only the planned pilot', () => {
    const { container } = render(<EducationLevels levels={levels} locale="en" />);

    const pilotCards = container.querySelectorAll('.vv-education-card.is-pilot');

    expect(pilotCards).toHaveLength(1);
    expect(pilotCards[0]).toHaveAttribute('data-stage', 'middle');

    expect(screen.getByText('Initial pilot focus')).toBeVisible();
  });

  it('provides an action only for the planned pilot', () => {
    render(<EducationLevels levels={levels} locale="en" />);

    const carousel = within(screen.getByRole('region', { name: 'Education levels' }));

    expect(carousel.getAllByRole('link')).toHaveLength(1);

    expect(carousel.getByRole('link', { name: 'Explore planned subjects' })).toHaveAttribute(
      'href',
      '#subjects',
    );

    expect(carousel.getAllByText('Future expansion')).toHaveLength(6);
  });

  it('renders accessible carousel navigation', () => {
    render(<EducationLevels levels={levels} locale="en" />);

    expect(screen.getByRole('button', { name: 'Previous education levels' })).toBeVisible();

    expect(screen.getByRole('button', { name: 'Next education levels' })).toBeVisible();
  });

  it('localizes education stages and actions in Hindi', () => {
    render(<EducationLevels levels={levels} locale="hi" />);

    const carousel = within(screen.getByRole('region', { name: 'शिक्षा स्तर' }));

    expect(carousel.getByRole('heading', { name: 'मध्य विद्यालय' })).toBeVisible();

    expect(carousel.getByRole('link', { name: 'प्रस्तावित विषय देखें' })).toHaveAttribute(
      'href',
      '#subjects',
    );

    expect(carousel.getByRole('button', { name: 'अगले शिक्षा स्तर' })).toBeVisible();
  });

  it('renders the empty state without pilot information', () => {
    render(<EducationLevels levels={[]} locale="en" />);

    expect(screen.getByText('No items available.')).toBeVisible();

    expect(screen.queryByText('Starting with Classes 6–8')).not.toBeInTheDocument();

    expect(screen.queryByRole('article')).not.toBeInTheDocument();
  });
});
