import { describe, expect, it } from 'vitest';

import { render, screen } from '@testing-library/react';

import {
  ExplorerPanel,
  ExplorerPagination,
  ExplorerRows,
  ExplorerStat,
} from './curriculum-explorer';

const pagination = {
  page: 2,
  limit: 20,
  total: 60,
  totalPages: 3,
  hasNext: true,
  hasPrevious: true,
};

describe('Curriculum Explorer', () => {
  it('renders the page heading and description', () => {
    render(
      <ExplorerPanel title="Grade 6 Mathematics" description="Curriculum version" back="/curricula">
        <p>Learning content</p>
      </ExplorerPanel>,
    );

    expect(
      screen.getByRole('heading', {
        name: 'Grade 6 Mathematics',
      }),
    ).toBeInTheDocument();

    expect(screen.getByText('Curriculum version')).toBeInTheDocument();

    expect(screen.getByText('Learning content')).toBeInTheDocument();
  });

  it('renders the back navigation', () => {
    render(
      <ExplorerPanel title="Curriculum versions" back="/curricula">
        <p>Content</p>
      </ExplorerPanel>,
    );

    expect(
      screen.getByRole('link', {
        name: 'Back to curriculum',
      }),
    ).toHaveAttribute('href', '/curricula');
  });

  it('renders statistics', () => {
    render(<ExplorerStat label="Learning units" value={12} />);

    expect(screen.getByText('Learning units')).toBeInTheDocument();

    expect(screen.getByText('12')).toBeInTheDocument();
  });

  it('renders an empty state', () => {
    render(<ExplorerRows empty>{null}</ExplorerRows>);

    expect(screen.getByText('No records found.')).toBeInTheDocument();
  });

  it('renders available records', () => {
    render(
      <ExplorerRows empty={false}>
        <li>Geometry</li>
        <li>Number systems</li>
      </ExplorerRows>,
    );

    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('renders next and previous pagination links', () => {
    render(<ExplorerPagination pagination={pagination} href="/curricula/example" />);

    expect(screen.getByRole('link', { name: 'Previous' })).toHaveAttribute(
      'href',
      '/curricula/example?page=1',
    );

    expect(screen.getByRole('link', { name: 'Next' })).toHaveAttribute(
      'href',
      '/curricula/example?page=3',
    );
  });

  it('preserves the selected unit during pagination', () => {
    render(
      <ExplorerPagination pagination={pagination} href="/curricula/example" unitId="unit-1" />,
    );

    expect(screen.getByRole('link', { name: 'Next' })).toHaveAttribute(
      'href',
      '/curricula/example?page=3&unitId=unit-1',
    );
  });

  it('does not render previous on the first page', () => {
    render(
      <ExplorerPagination
        pagination={{
          ...pagination,
          page: 1,
          hasPrevious: false,
        }}
        href="/curricula/example"
      />,
    );

    expect(
      screen.queryByRole('link', {
        name: 'Previous',
      }),
    ).not.toBeInTheDocument();
  });

  it('does not render next on the last page', () => {
    render(
      <ExplorerPagination
        pagination={{
          ...pagination,
          page: 3,
          hasNext: false,
        }}
        href="/curricula/example"
      />,
    );

    expect(
      screen.queryByRole('link', {
        name: 'Next',
      }),
    ).not.toBeInTheDocument();
  });

  it('handles empty pagination results', () => {
    render(
      <ExplorerPagination
        pagination={{
          page: 1,
          limit: 20,
          total: 0,
          totalPages: 0,
          hasNext: false,
          hasPrevious: false,
        }}
        href="/curricula/example"
      />,
    );

    expect(screen.getByText('Page 1 of 1 · 0 records')).toBeInTheDocument();
  });
});
