import { cleanup, render, screen, within } from '@testing-library/react';

import { afterEach, describe, expect, it } from 'vitest';

import type {
  RoleCatalogItem,
  PermissionCatalogItem,
} from '@/lib/auth/authorization-catalog.types';

import { AuthorizationRoleList } from './authorization-role-list';

import { CatalogSearch } from './catalog-search';

const permission: PermissionCatalogItem = {
  id: '11111111-1111-4111-8111-111111111111',
  code: 'identity.role.read',
  name: 'Read roles',
  description: 'Read registered authorization roles.',
};

const administrator: RoleCatalogItem = {
  id: '22222222-2222-4222-8222-222222222222',
  code: 'ADMIN',
  name: 'Administrator',
  description: 'Manage platform operations.',
  permissions: [permission],
};

const superAdministrator: RoleCatalogItem = {
  id: '33333333-3333-4333-8333-333333333333',
  code: 'SUPER_ADMIN',
  name: 'Super Administrator',
  description: 'Protected administration role.',
  permissions: [
    permission,
    {
      id: '44444444-4444-4444-8444-444444444444',
      code: 'identity.permission.read',
      name: 'Read permissions',
      description: null,
    },
  ],
};

const student: RoleCatalogItem = {
  id: '55555555-5555-4555-8555-555555555555',
  code: 'STUDENT',
  name: 'Student',
  description: null,
  permissions: [],
};

afterEach(cleanup);

describe('Authorization role directory', () => {
  it('renders each registered role exactly once', () => {
    render(<AuthorizationRoleList roles={[administrator, superAdministrator, student]} />);

    const list = screen.getByRole('list', {
      name: 'Platform roles',
    });

    expect(within(list).getAllByRole('listitem')).toHaveLength(3);

    expect(within(list).getAllByRole('link')).toHaveLength(3);
  });

  it('renders the actual role name and code', () => {
    render(<AuthorizationRoleList roles={[administrator]} />);

    expect(
      screen.getByRole('heading', {
        name: 'Administrator',
      }),
    ).toBeTruthy();

    expect(screen.getByText('ADMIN')).toBeTruthy();

    expect(screen.getByText('Manage platform operations.')).toBeTruthy();
  });

  it('displays actual assigned permission counts', () => {
    render(<AuthorizationRoleList roles={[administrator, superAdministrator, student]} />);

    expect(screen.getByText('1 assigned permissions')).toBeTruthy();

    expect(screen.getByText('2 assigned permissions')).toBeTruthy();

    expect(screen.getByText('0 assigned permissions')).toBeTruthy();
  });

  it('identifies only SUPER_ADMIN as protected', () => {
    render(<AuthorizationRoleList roles={[administrator, superAdministrator]} />);

    const protectedLink = screen.getByRole('link', {
      name: 'View role: Super Administrator',
    });

    const regularLink = screen.getByRole('link', {
      name: 'View role: Administrator',
    });

    expect(within(protectedLink).getByText('Protected role')).toBeTruthy();

    expect(within(regularLink).queryByText('Protected role')).toBeNull();
  });

  it('preserves the existing role details destination', () => {
    render(<AuthorizationRoleList roles={[administrator]} />);

    expect(
      screen
        .getByRole('link', {
          name: 'View role: Administrator',
        })
        .getAttribute('href'),
    ).toBe('/access-management/roles/ADMIN');
  });

  it('provides a fallback for missing descriptions', () => {
    render(<AuthorizationRoleList roles={[student]} />);

    expect(screen.getByText('No description available.')).toBeTruthy();
  });

  it('provides a useful empty search state', () => {
    render(<AuthorizationRoleList roles={[]} />);

    expect(
      screen.getByRole('heading', {
        name: 'No roles found',
      }),
    ).toBeTruthy();

    expect(
      screen
        .getByRole('link', {
          name: 'Reset search',
        })
        .getAttribute('href'),
    ).toBe('/access-management/roles');
  });

  it('supports unknown future role codes without crashing', () => {
    render(
      <AuthorizationRoleList
        roles={[
          {
            ...administrator,
            code: 'FUTURE_ROLE',
            name: 'Future Role',
          },
        ]}
      />,
    );

    expect(
      screen.getByRole('link', {
        name: 'View role: Future Role',
      }),
    ).toBeTruthy();
  });
});

describe('Responsive catalog search', () => {
  it('preserves the existing GET search contract', () => {
    render(
      <CatalogSearch
        action="/access-management/roles"
        search="content"
        placeholder="Search roles"
        embedded
      />,
    );

    const form = screen.getByRole('form', {
      name: 'Search catalog',
    }) as HTMLFormElement;

    expect(form.method).toBe('get');

    expect(form.getAttribute('action')).toBe('/access-management/roles');

    expect(new FormData(form).get('search')).toBe('content');
  });

  it('restores the search value and input length limit', () => {
    render(
      <CatalogSearch action="/access-management/roles" search="admin" placeholder="Search roles" />,
    );

    const input = screen.getByRole('searchbox') as HTMLInputElement;

    expect(input.value).toBe('admin');
    expect(input.maxLength).toBe(100);
  });

  it('provides a clear action for active searches', () => {
    render(
      <CatalogSearch
        action="/access-management/roles"
        search="student"
        placeholder="Search roles"
      />,
    );

    expect(screen.getByRole('link', { name: 'Clear' }).getAttribute('href')).toBe(
      '/access-management/roles',
    );
  });

  it('hides the clear action when no search is active', () => {
    render(
      <CatalogSearch action="/access-management/roles" search="" placeholder="Search roles" />,
    );

    expect(
      screen.queryByRole('link', {
        name: 'Clear',
      }),
    ).toBeNull();
  });

  it('preserves compatibility with the permissions catalog', () => {
    render(
      <CatalogSearch
        action="/access-management/permissions"
        search="identity"
        placeholder="Search permissions"
      />,
    );

    const form = screen.getByRole('form', {
      name: 'Search catalog',
    });

    expect(form.getAttribute('action')).toBe('/access-management/permissions');

    expect(form.classList.contains('admin-panel')).toBe(true);

    expect(screen.getByRole('link', { name: 'Clear' }).getAttribute('href')).toBe(
      '/access-management/permissions',
    );
  });
});
