import { cleanup, render, screen } from '@testing-library/react';

import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  usePathname: () => '/access-management/roles',
}));

import { AdminNavigation } from './admin-navigation';

import { AuthorizationRoleList } from './authorization-role-list';

import { AuthorizationPermissionList } from './authorization-permission-list';

const permission = {
  id: 'permission-1',
  code: 'curriculum.create',
  name: 'Create curriculum',
  description: null,
};

const role = {
  id: 'role-1',
  code: 'ADMIN',
  name: 'Administrator',
  description: null,
  permissions: [permission],
};

afterEach(cleanup);

describe('Authorization catalog components', () => {
  it('renders role details navigation', () => {
    render(<AuthorizationRoleList roles={[role]} />);

    expect(
      screen
        .getByRole('link', {
          name: /Administrator/,
        })
        .getAttribute('href'),
    ).toBe('/access-management/roles/ADMIN');
  });

  it('renders assigned permission counts', () => {
    render(<AuthorizationRoleList roles={[role]} />);

    expect(screen.getByText('1 assigned permissions')).toBeTruthy();
  });

  it('renders an empty role state', () => {
    render(<AuthorizationRoleList roles={[]} />);

    expect(screen.getByText('No roles found')).toBeTruthy();
  });

  it('renders assigned permission codes', () => {
    render(<AuthorizationPermissionList permissions={[permission]} assigned />);

    expect(screen.getByText('curriculum.create')).toBeTruthy();

    expect(screen.getByText('Assigned')).toBeTruthy();
  });

  it('renders roles with no permissions', () => {
    render(<AuthorizationPermissionList permissions={[]} assigned />);

    expect(screen.getByText('No permissions assigned')).toBeTruthy();
  });

  it('shows role navigation to authorized users', () => {
    render(<AdminNavigation permissions={['identity.role.read']} />);

    expect(
      screen.getByRole('link', {
        name: 'Roles',
      }),
    ).toBeTruthy();

    expect(
      screen.queryByRole('link', {
        name: 'Permissions',
      }),
    ).toBeNull();
  });

  it('shows permission navigation independently', () => {
    render(<AdminNavigation permissions={['identity.permission.read']} />);

    expect(
      screen.getByRole('link', {
        name: 'Permissions',
      }),
    ).toBeTruthy();

    expect(
      screen.queryByRole('link', {
        name: 'Roles',
      }),
    ).toBeNull();
  });

  it('hides restricted catalog navigation', () => {
    render(<AdminNavigation permissions={['curriculum.read']} />);

    expect(
      screen.queryByRole('link', {
        name: 'Roles',
      }),
    ).toBeNull();

    expect(
      screen.queryByRole('link', {
        name: 'Permissions',
      }),
    ).toBeNull();
  });
});
