import { describe, expect, it } from 'vitest';

import { render, screen } from '@testing-library/react';

import { AdminUserPagination } from './admin-user-pagination';

describe('AdminUserPagination', () => {
  it('preserves filters when navigating', () => {
    render(
      <AdminUserPagination
        query={{
          search: 'student',
          status: 'ACTIVE',
          role: 'STUDENT',
          limit: 20,
          offset: 20,
        }}
        page={{
          items: [],
          pagination: {
            limit: 20,
            offset: 20,
            total: 100,
            hasMore: true,
          },
        }}
      />,
    );

    const next = screen.getByRole('link', { name: 'Next' });
    const href = next.getAttribute('href') ?? '';

    const params = new URL(href, 'http://localhost:3003').searchParams;

    expect(params.get('search')).toBe('student');
    expect(params.get('status')).toBe('ACTIVE');
    expect(params.get('role')).toBe('STUDENT');
    expect(params.get('offset')).toBe('40');
  });

  it('hides navigation on an empty first page', () => {
    render(
      <AdminUserPagination
        query={{ limit: 20, offset: 0 }}
        page={{
          items: [],
          pagination: {
            limit: 20,
            offset: 0,
            total: 0,
            hasMore: false,
          },
        }}
      />,
    );

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('Showing 0 - 0 of 0 users')).toBeInTheDocument();
  });

  it('prevents navigation beyond the backend offset limit', () => {
    render(
      <AdminUserPagination
        query={{ limit: 20, offset: 10000 }}
        page={{
          items: [],
          pagination: {
            limit: 20,
            offset: 10000,
            total: 20000,
            hasMore: true,
          },
        }}
      />,
    );

    expect(screen.queryByRole('link', { name: 'Next' })).not.toBeInTheDocument();

    expect(screen.getByRole('link', { name: 'Previous' })).toBeInTheDocument();
  });
});
