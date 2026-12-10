import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { mockCatalogProvider } from '@/lib/public/mock-catalog';
import { SubjectDiscovery } from './subject-discovery';

const subjects = mockCatalogProvider.getCatalog().subjects;

describe('SubjectDiscovery', () => {
  it('renders eleven subjects and three planned pilot labels', () => {
    render(<SubjectDiscovery subjects={subjects} locale="en" />);
    expect(screen.getAllByRole('article')).toHaveLength(11);
    expect(screen.getAllByText('Planned pilot')).toHaveLength(3);
  });
  it('filters science and restores all subjects', () => {
    render(<SubjectDiscovery subjects={subjects} locale="en" />);
    const filters = screen.getByRole('group', { name: 'Subject categories' });
    fireEvent.click(within(filters).getByRole('button', { name: 'Science' }));
    expect(screen.getAllByRole('article')).toHaveLength(3);
    expect(screen.getByRole('heading', { name: 'Physics' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Mathematics' })).toBeNull();
    fireEvent.click(within(filters).getByRole('button', { name: 'All subjects' }));
    expect(screen.getAllByRole('article')).toHaveLength(11);
  });
  it('localizes filters and subject titles', () => {
    render(<SubjectDiscovery subjects={subjects} locale="hi" />);
    expect(screen.getByRole('button', { name: 'सभी विषय' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('heading', { name: 'गणित' })).toBeVisible();
  });
  it('renders an empty state', () => {
    render(<SubjectDiscovery subjects={[]} locale="en" />);
    expect(screen.getByText('No subjects available.')).toBeVisible();
  });
});
