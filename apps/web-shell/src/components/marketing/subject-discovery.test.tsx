import {
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';

import { describe, expect, it } from 'vitest';

import { mockCatalogProvider } from '@/lib/public/mock-catalog';

import { SubjectDiscovery } from './subject-discovery';

const subjects = mockCatalogProvider.getCatalog().subjects;

describe('SubjectDiscovery', () => {
  function mount(locale: 'en' | 'hi' = 'en') {
    return render(
      <SubjectDiscovery
        subjects={subjects}
        locale={locale}
      />,
    );
  }

  function getSubjectCards(locale: 'en' | 'hi' = 'en') {
    return within(
      screen.getByRole('group', {
        name: locale === 'hi' ? 'विषय' : 'Subjects',
      }),
    );
  }

  it('renders eleven subjects and three planned pilot labels', () => {
    mount();

    const cards = getSubjectCards();

    expect(
      cards.getAllByRole('article'),
    ).toHaveLength(11);

    expect(
      cards.getAllByText('Planned pilot'),
    ).toHaveLength(3);
  });

  it('filters science and restores all subjects', () => {
    mount();

    const filters = within(
      screen.getByRole('group', {
        name: 'Subject categories',
      }),
    );

    const science = filters.getByRole('button', {
      name: 'Science',
    });

    const all = filters.getByRole('button', {
      name: 'All subjects',
    });

    fireEvent.click(science);

    expect(science).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    expect(all).toHaveAttribute(
      'aria-pressed',
      'false',
    );

    const cards = getSubjectCards();

    expect(
      cards.getAllByRole('article'),
    ).toHaveLength(3);

    for (const subject of [
      'Physics',
      'Chemistry',
      'Biology',
    ]) {
      expect(
        cards.getByRole('heading', {
          name: subject,
        }),
      ).toBeVisible();
    }

    expect(
      cards.queryByRole('heading', {
        name: 'Mathematics',
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole('status'),
    ).toHaveTextContent('3 subjects');

    fireEvent.click(all);

    expect(all).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    expect(science).toHaveAttribute(
      'aria-pressed',
      'false',
    );

    expect(
      getSubjectCards().getAllByRole('article'),
    ).toHaveLength(11);

    expect(
      getSubjectCards().getByRole('heading', {
        name: 'Mathematics',
      }),
    ).toBeVisible();

    expect(
      screen.getByRole('status'),
    ).toHaveTextContent('11 subjects');
  });

  it('localizes filters and subject titles', () => {
    mount('hi');

    expect(
      screen.getByRole('button', {
        name: 'सभी विषय',
      }),
    ).toHaveAttribute('aria-pressed', 'true');

    expect(
      getSubjectCards('hi').getByRole('heading', {
        name: 'गणित',
      }),
    ).toBeVisible();

    expect(
      getSubjectCards('hi').getAllByRole('article'),
    ).toHaveLength(11);
  });

  it('renders an empty state', () => {
    render(
      <SubjectDiscovery
        subjects={[]}
        locale="en"
      />,
    );

    expect(
      screen.getByText('No subjects available.'),
    ).toBeVisible();

    expect(
      screen.queryByRole('article'),
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole('status'),
    ).toHaveTextContent('0 subjects');
  });
});
