import { cleanup, render, screen, within } from '@testing-library/react';

import { afterEach, describe, expect, it } from 'vitest';

import type { AdminUserPage, AdminUserQuery, AdminUserSummary } from '@/lib/auth/admin-user.types';

import { AdminUserFilters } from './admin-user-filters';
import { AdminUserTable } from './admin-user-table';
import { AdminUserPagination } from './admin-user-pagination';

const user: AdminUserSummary = {
  id: '11111111-1111-4111-8111-111111111111',
  displayName: 'Example Learner',
  email: 'learner@example.com',
  status: 'ACTIVE',
  emailVerifiedAt: '2026-01-01T10:00:00.000Z',
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '2026-01-01T10:00:00.000Z',
  roles: [
    {
      code: 'STUDENT',
      name: 'Student',
    },
  ],
};

const query: AdminUserQuery = {
  limit: 20,
  offset: 0,
};

function makePage(
  overrides: Partial<AdminUserPage['pagination']> = {},
  items: readonly AdminUserSummary[] = [user],
): AdminUserPage {
  return {
    items,
    pagination: {
      limit: 20,
      offset: 0,
      total: items.length,
      hasMore: false,
      ...overrides,
    },
  };
}

afterEach(cleanup);

describe('User directory filters', () => {
  it('uses the existing server-side GET search contract', () => {
    render(<AdminUserFilters query={query} />);

    const form = screen.getByRole<HTMLFormElement>('form', {
      name: 'Filter users',
    });

    expect(form.getAttribute('action')).toBe('/users');
    expect(form.method).toBe('get');

    expect(new FormData(form).has('offset')).toBe(false);
  });

  it('restores search and selected filters from the query', () => {
    render(
      <AdminUserFilters
        query={{
          ...query,
          search: 'learner',
          status: 'ACTIVE',
          role: 'STUDENT',
        }}
      />,
    );

    expect(screen.getByLabelText<HTMLInputElement>('Search users').value).toBe('learner');

    expect(screen.getByLabelText<HTMLSelectElement>('Account status').value).toBe('ACTIVE');

    expect(screen.getByLabelText<HTMLSelectElement>('Role').value).toBe('STUDENT');
  });

  it('provides a clear filters action', () => {
    render(<AdminUserFilters query={{ ...query, search: 'learner' }} />);

    expect(screen.getByRole('link', { name: 'Clear filters' }).getAttribute('href')).toBe('/users');
  });

  it('does not show clear filters when none are applied', () => {
    render(<AdminUserFilters query={query} />);

    expect(screen.queryByRole('link', { name: 'Clear filters' })).toBeNull();
  });
});

describe('Responsive user directory', () => {
  it('renders account information in both responsive presentations', () => {
    const { container } = render(<AdminUserTable users={[user]} canReadDetails />);

    const table = container.querySelector('table');
    const cards = container.querySelector('ul');

    expect(table).not.toBeNull();
    expect(cards).not.toBeNull();

    expect(table?.textContent).toContain(user.displayName);
    expect(cards?.textContent).toContain(user.displayName);
    expect(cards?.textContent).toContain(user.email);
  });

  it('preserves the authorized user details destination', () => {
    const { container } = render(<AdminUserTable users={[user]} canReadDetails />);

    const links = container.querySelectorAll('a[href="/users/' + user.id + '"]');

    expect(links).toHaveLength(2);
  });

  it('does not expose user details links without permission', () => {
    const { container } = render(<AdminUserTable users={[user]} canReadDetails={false} />);

    expect(container.querySelectorAll('a[href^="/users/"]')).toHaveLength(0);

    expect(container.textContent).toContain('Restricted');
  });

  it('displays an explicit empty state', () => {
    render(<AdminUserTable users={[]} canReadDetails />);

    expect(screen.getByText('No users found')).toBeTruthy();

    expect(screen.getByRole('link', { name: 'Reset search' }).getAttribute('href')).toBe('/users');
  });

  it('handles accounts without email addresses', () => {
    const { container } = render(
      <AdminUserTable
        users={[
          {
            ...user,
            email: null,
            emailVerifiedAt: null,
          },
        ]}
        canReadDetails
      />,
    );

    expect(container.textContent).toContain('No email');
  });
});

describe('User directory pagination', () => {
  it('disables previous navigation on the first page', () => {
    render(<AdminUserPagination query={query} page={makePage()} />);

    expect(
      screen.getByRole<HTMLButtonElement>('button', {
        name: 'Previous',
      }).disabled,
    ).toBe(true);
  });

  it('disables next navigation on the final page', () => {
    render(<AdminUserPagination query={query} page={makePage()} />);

    expect(
      screen.getByRole<HTMLButtonElement>('button', {
        name: 'Next',
      }).disabled,
    ).toBe(true);
  });

  it('preserves all filters when navigating forward', () => {
    render(
      <AdminUserPagination
        query={{
          ...query,
          search: 'Example Learner',
          status: 'ACTIVE',
          role: 'STUDENT',
        }}
        page={makePage({
          total: 41,
          hasMore: true,
        })}
      />,
    );

    const navigation = screen.getByRole('navigation', {
      name: 'User pagination',
    });

    const href = within(navigation).getByRole('link', { name: 'Next' }).getAttribute('href');

    const url = new URL(href ?? '', 'http://localhost');

    expect(url.pathname).toBe('/users');
    expect(url.searchParams.get('search')).toBe('Example Learner');
    expect(url.searchParams.get('status')).toBe('ACTIVE');
    expect(url.searchParams.get('role')).toBe('STUDENT');
    expect(url.searchParams.get('offset')).toBe('20');
  });

  it('respects the maximum supported offset', () => {
    render(
      <AdminUserPagination
        query={{ ...query, offset: 10000 }}
        page={makePage({
          offset: 10000,
          total: 12000,
          hasMore: true,
        })}
      />,
    );

    expect(
      screen.getByRole<HTMLButtonElement>('button', {
        name: 'Next',
      }).disabled,
    ).toBe(true);

    expect(screen.getByText('Refine your filters to find additional accounts.')).toBeTruthy();
  });

  it('shows zero results without an invalid record range', () => {
    render(<AdminUserPagination query={query} page={makePage({}, [])} />);

    expect(screen.getByText('Showing 0 - 0 of 0 users')).toBeTruthy();
  });
});
