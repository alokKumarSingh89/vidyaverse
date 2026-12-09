import { cleanup, render, screen, within } from '@testing-library/react';

import { afterEach, describe, expect, it } from 'vitest';

import type { CurriculumSummary } from '@/lib/auth/curriculum.types';

import { CurriculumSearch } from './curriculum-search';

import { CurriculumPagination, curriculumPageHref } from './curriculum-pagination';

import { CurriculumTable } from './curriculum-table';

afterEach(cleanup);

const curriculum: CurriculumSummary = {
  id: 'curriculum-1',
  name: 'Grade 6 Mathematics',
  code: 'CBSE-MATH-6',
  status: 'ACTIVE',
};

const pagination = {
  page: 2,
  totalPages: 3,
  total: 45,
  itemCount: 20,
  limit: 20,
  search: 'mathematics',
  hasPrevious: true,
  hasNext: true,
};

describe('Curriculum search', () => {
  it('uses a GET form', () => {
    render(<CurriculumSearch search="" />);

    const form = screen.getByRole('form', {
      name: 'Search curriculum catalog',
    });

    expect(form.getAttribute('method')).toBe('GET');
    expect(form.getAttribute('action')).toBe('/curricula');
  });

  it('preserves the current search', () => {
    render(<CurriculumSearch search="mathematics" />);

    const input = screen.getByRole('searchbox') as HTMLInputElement;

    expect(input.value).toBe('mathematics');
  });

  it('resets pagination when submitting a new search', () => {
    render(<CurriculumSearch search="" />);

    const form = screen.getByRole('form');

    expect(form.querySelector('[name="page"]')).toBeNull();
  });

  it('provides a clear action when searching', () => {
    render(<CurriculumSearch search="science" />);

    expect(
      screen
        .getByRole('link', {
          name: 'Clear curriculum search',
        })
        .getAttribute('href'),
    ).toBe('/curricula');
  });

  it('hides the clear action without a search', () => {
    render(<CurriculumSearch search="" />);

    expect(
      screen.queryByRole('link', {
        name: 'Clear curriculum search',
      }),
    ).toBeNull();
  });
});

describe('Responsive curriculum table', () => {
  it('renders each curriculum name only once', () => {
    render(<CurriculumTable items={[curriculum]} />);

    expect(screen.getAllByText(curriculum.name)).toHaveLength(1);
  });

  it('links the curriculum name to its versions', () => {
    render(<CurriculumTable items={[curriculum]} />);

    expect(
      screen
        .getByRole('link', {
          name: curriculum.name,
        })
        .getAttribute('href'),
    ).toBe('/curricula/curriculum-1/versions');
  });

  it('provides an accessible view versions action', () => {
    render(<CurriculumTable items={[curriculum]} />);

    expect(
      screen
        .getByRole('link', {
          name: `View versions of ${curriculum.name}`,
        })
        .getAttribute('href'),
    ).toBe('/curricula/curriculum-1/versions');
  });

  it('renders the real catalog status', () => {
    render(<CurriculumTable items={[curriculum]} />);

    expect(screen.getByText('ACTIVE')).toBeInTheDocument();
  });

  it('provides search-specific empty state messaging', () => {
    render(<CurriculumTable items={[]} search="unknown" />);

    expect(screen.getByText('No curricula found')).toBeInTheDocument();

    expect(screen.getByRole('link', { name: 'Clear search' }).getAttribute('href')).toBe(
      '/curricula',
    );
  });
});

describe('Curriculum pagination', () => {
  it('displays the current record range', () => {
    render(<CurriculumPagination {...pagination} />);

    expect(screen.getByText('Showing 21–40 of 45')).toBeInTheDocument();
  });

  it('preserves search when navigating', () => {
    render(<CurriculumPagination {...pagination} />);

    const navigation = screen.getByRole('navigation', {
      name: 'Curriculum pagination',
    });

    expect(within(navigation).getByRole('link', { name: 'Next' }).getAttribute('href')).toBe(
      '/curricula?page=3&search=mathematics',
    );
  });

  it('disables previous on the first page', () => {
    render(<CurriculumPagination {...pagination} page={1} hasPrevious={false} />);

    const previous = screen.getByRole('button', {
      name: 'Previous',
    }) as HTMLButtonElement;

    expect(previous.disabled).toBe(true);
  });

  it('disables next on the last page', () => {
    render(<CurriculumPagination {...pagination} page={3} itemCount={5} hasNext={false} />);

    const next = screen.getByRole('button', {
      name: 'Next',
    }) as HTMLButtonElement;

    expect(next.disabled).toBe(true);

    expect(screen.getByText('Showing 41–45 of 45')).toBeInTheDocument();
  });

  it('handles empty results', () => {
    render(
      <CurriculumPagination
        {...pagination}
        page={1}
        totalPages={0}
        total={0}
        itemCount={0}
        hasPrevious={false}
        hasNext={false}
      />,
    );

    expect(screen.getByText('Showing 0–0 of 0')).toBeInTheDocument();
  });

  it('enforces the existing maximum page boundary', () => {
    render(
      <CurriculumPagination {...pagination} page={1000} totalPages={1001} total={20020} hasNext />,
    );

    const next = screen.getByRole('button', {
      name: 'Next',
    }) as HTMLButtonElement;

    expect(next.disabled).toBe(true);
  });

  it('encodes special characters in search queries', () => {
    const href = curriculumPageHref(2, 'Math & Science');

    const url = new URL(href, 'http://localhost');

    expect(url.searchParams.get('page')).toBe('2');

    expect(url.searchParams.get('search')).toBe('Math & Science');
  });
});
