import { cleanup, render, screen, within } from '@testing-library/react';

import { afterEach, describe, expect, it } from 'vitest';

import { AdminBreadcrumbs } from './admin-breadcrumbs';

afterEach(cleanup);

const items = [
  {
    label: 'Access management',
    href: '/access-management',
  },
  {
    label: 'Roles',
    href: '/access-management/roles',
  },
  {
    label: 'Administrator',
    href: '/access-management/roles/ADMIN',
  },
  {
    label: 'Edit permissions',
  },
] as const;

describe('Admin breadcrumbs', () => {
  it('does not render navigation when empty', () => {
    render(<AdminBreadcrumbs items={[]} />);

    expect(
      screen.queryByRole('navigation', {
        name: 'Breadcrumb',
      }),
    ).toBeNull();
  });

  it('renders the complete navigation hierarchy', () => {
    render(<AdminBreadcrumbs items={items} />);

    const navigation = screen.getByRole('navigation', {
      name: 'Breadcrumb',
    });

    const entries = within(navigation).getAllByRole('listitem');

    expect(entries.map((entry) => entry.textContent)).toEqual([
      'Access management',
      'Roles',
      'Administrator',
      'Edit permissions',
    ]);
  });

  it('links to the parent role details page', () => {
    render(<AdminBreadcrumbs items={items} />);

    expect(screen.getByRole('link', { name: 'Administrator' }).getAttribute('href')).toBe(
      '/access-management/roles/ADMIN',
    );
  });

  it('identifies the current page accessibly', () => {
    render(<AdminBreadcrumbs items={items} />);

    expect(screen.getByText('Edit permissions').getAttribute('aria-current')).toBe('page');
  });

  it('does not render the current page as a link', () => {
    render(<AdminBreadcrumbs items={items} />);

    expect(
      screen.queryByRole('link', {
        name: 'Edit permissions',
      }),
    ).toBeNull();
  });

  it('does not link the final item even when it has an href', () => {
    render(
      <AdminBreadcrumbs
        items={[
          {
            label: 'Roles',
            href: '/access-management/roles',
          },
        ]}
      />,
    );

    expect(screen.queryByRole('link')).toBeNull();

    expect(screen.getByText('Roles').getAttribute('aria-current')).toBe('page');
  });
});
