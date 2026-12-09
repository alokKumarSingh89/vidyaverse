import Link from 'next/link';
import { cleanup, render, screen, within } from '@testing-library/react';

import { afterEach, describe, expect, it } from 'vitest';

import type {
  PermissionCatalogItem,
  RoleCatalogItem,
} from '@/lib/auth/authorization-catalog.types';

import { AdminRoleDetails } from './admin-role-details';

import { AuthorizationPermissionList } from './authorization-permission-list';

const permissions: PermissionCatalogItem[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    code: 'identity.role.read',
    name: 'Read roles',
    description: 'Read registered roles.',
  },
  {
    id: '22222222-2222-4222-8222-222222222222',
    code: 'identity.permission.read',
    name: 'Read permissions',
    description: 'Read registered permissions.',
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    code: 'curriculum.read',
    name: 'Read curricula',
    description: null,
  },
];

const administrator: RoleCatalogItem = {
  id: '44444444-4444-4444-8444-444444444444',
  code: 'ADMIN',
  name: 'Administrator',
  description: 'Manage platform operations.',
  permissions,
};

const superAdministrator: RoleCatalogItem = {
  ...administrator,
  id: '55555555-5555-4555-8555-555555555555',
  code: 'SUPER_ADMIN',
  name: 'Super Administrator',
};

function EditAction() {
  return <Link href="/access-management/roles/ADMIN/edit">Edit permissions</Link>;
}

afterEach(cleanup);

describe('Admin role details', () => {
  it('renders the role profile once', () => {
    render(<AdminRoleDetails role={administrator} />);

    expect(
      screen.getAllByRole('region', {
        name: 'Role profile',
      }),
    ).toHaveLength(1);

    expect(
      screen.getByRole('heading', {
        name: 'Administrator',
      }),
    ).toBeTruthy();
  });

  it('renders the actual role code and description', () => {
    render(<AdminRoleDetails role={administrator} />);

    expect(screen.getByText('ADMIN')).toBeTruthy();

    expect(screen.getByText('Manage platform operations.')).toBeTruthy();
  });

  it('renders the actual assigned permission count', () => {
    render(<AdminRoleDetails role={administrator} />);

    expect(screen.getByTestId('assigned-permission-count').textContent).toBe('3');
  });

  it('preserves navigation to the role directory', () => {
    render(<AdminRoleDetails role={administrator} />);

    expect(screen.getByRole('link', { name: 'All roles' }).getAttribute('href')).toBe(
      '/access-management/roles',
    );
  });

  it('renders the supplied permission edit action', () => {
    render(<AdminRoleDetails role={administrator} editAction={<EditAction />} />);

    expect(
      screen
        .getByRole('link', {
          name: 'Edit permissions',
        })
        .getAttribute('href'),
    ).toBe('/access-management/roles/ADMIN/edit');
  });

  it('does not introduce an edit action for read-only access', () => {
    render(<AdminRoleDetails role={administrator} />);

    expect(
      screen.queryByRole('link', {
        name: 'Edit permissions',
      }),
    ).toBeNull();
  });

  it('identifies protected system roles', () => {
    render(<AdminRoleDetails role={superAdministrator} />);

    expect(screen.getByText('Protected role')).toBeTruthy();

    expect(
      screen.getByRole('heading', {
        name: 'Protected system role',
      }),
    ).toBeTruthy();
  });

  it('suppresses edit actions for protected roles', () => {
    render(<AdminRoleDetails role={superAdministrator} editAction={<EditAction />} />);

    expect(
      screen.queryByRole('link', {
        name: 'Edit permissions',
      }),
    ).toBeNull();
  });

  it('renders a zero-permission role correctly', () => {
    render(
      <AdminRoleDetails
        role={{
          ...administrator,
          permissions: [],
        }}
      />,
    );

    expect(screen.getByTestId('assigned-permission-count').textContent).toBe('0');

    expect(
      screen.getByRole('heading', {
        name: 'No permissions assigned',
      }),
    ).toBeTruthy();
  });

  it('provides a fallback for missing descriptions', () => {
    render(
      <AdminRoleDetails
        role={{
          ...administrator,
          description: null,
        }}
      />,
    );

    expect(screen.getByText('No description available.')).toBeTruthy();
  });

  it('explains the existing secure permission workflow', () => {
    render(<AdminRoleDetails role={administrator} />);

    const security = screen.getByRole('complementary', {
      name: 'Role security information',
    });

    expect(security.textContent).toContain('password confirmation');

    expect(security.textContent).toContain('email OTP verification');
  });
});

describe('Grouped permission presentation', () => {
  it('renders all permissions exactly once', () => {
    render(<AuthorizationPermissionList permissions={permissions} assigned />);

    expect(screen.getAllByRole('listitem')).toHaveLength(3);
  });

  it('renders the registered permission codes', () => {
    render(<AuthorizationPermissionList permissions={permissions} />);

    for (const permission of permissions) {
      expect(screen.getByText(permission.code)).toBeTruthy();
    }
  });

  it('displays assigned indicators for role permissions', () => {
    render(<AuthorizationPermissionList permissions={permissions} assigned />);

    expect(screen.getAllByText('Assigned')).toHaveLength(3);
  });

  it('does not display assigned indicators in the permission catalog', () => {
    render(<AuthorizationPermissionList permissions={permissions} />);

    expect(screen.queryByText('Assigned')).toBeNull();
  });

  it('preserves permission descriptions', () => {
    render(<AuthorizationPermissionList permissions={permissions} />);

    const row = screen.getByText('identity.role.read').closest('li');

    expect(row).not.toBeNull();

    expect(within(row!).getByText('Read registered roles.')).toBeTruthy();
  });

  it('preserves the standalone catalog empty state', () => {
    render(<AuthorizationPermissionList permissions={[]} />);

    expect(
      screen.getByRole('heading', {
        name: 'No permissions found',
      }),
    ).toBeTruthy();
  });
});
