import { describe, expect, it, vi } from 'vitest';

import { render, screen } from '@testing-library/react';

import type { AdminUserDetails as UserDetails } from '@/lib/auth/admin-user.types';

import { AdminUserDetails } from './admin-user-details';
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
  }),
}));
const user: UserDetails = {
  id: '123e4567-e89b-42d3-a456-426614174000',
  email: 'student@example.com',
  displayName: 'Test Student',
  status: 'ACTIVE',
  emailVerifiedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  hasCredential: true,
  roles: [
    {
      code: 'STUDENT',
      name: 'Student',
    },
  ],
  sessions: {
    total: 5,
    active: 3,
    revoked: 1,
    expired: 1,
  },
  devices: {
    total: 4,
    active: 2,
    revoked: 2,
  },
};

describe('AdminUserDetails', () => {
  it('renders the page heading', () => {
    render(<AdminUserDetails user={user} canListUsers />);

    expect(
      screen.getByRole('heading', {
        name: 'User details',
        level: 1,
      }),
    ).toBeInTheDocument();
  });

  it('renders the user profile', () => {
    render(<AdminUserDetails user={user} canListUsers />);

    expect(
      screen.getByRole('heading', {
        name: 'Test Student',
      }),
    ).toBeInTheDocument();

    expect(screen.getByText('TS')).toBeInTheDocument();

    expect(screen.getByText('ACTIVE')).toBeInTheDocument();
  });

  it('renders verified email status', () => {
    render(<AdminUserDetails user={user} canListUsers />);

    expect(screen.getByText('Verified')).toBeInTheDocument();
  });

  it('handles unverified email accounts', () => {
    render(<AdminUserDetails user={{ ...user, emailVerifiedAt: null }} canListUsers />);

    expect(screen.getByText('Not verified')).toBeInTheDocument();
  });

  it('handles accounts without an email address', () => {
    render(<AdminUserDetails user={{ ...user, email: null }} canListUsers />);

    expect(screen.getByText('No email address')).toBeInTheDocument();
  });

  it('handles accounts without credentials', () => {
    render(<AdminUserDetails user={{ ...user, hasCredential: false }} canListUsers />);

    expect(screen.getByText('Not configured')).toBeInTheDocument();
  });

  it('renders live session and device totals', () => {
    render(<AdminUserDetails user={user} canListUsers />);

    expect(screen.getByText('/ 5 total')).toBeInTheDocument();

    expect(screen.getByText('/ 4 total')).toBeInTheDocument();

    expect(
      screen.getByRole('heading', {
        name: 'Active sessions',
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('heading', {
        name: 'Active devices',
      }),
    ).toBeInTheDocument();
  });

  it('renders assigned role information', () => {
    render(<AdminUserDetails user={user} canListUsers />);

    expect(screen.getByText('STUDENT')).toBeInTheDocument();
  });

  it('handles accounts without assigned roles', () => {
    render(<AdminUserDetails user={{ ...user, roles: [] }} canListUsers />);

    expect(screen.getByText('No roles assigned')).toBeInTheDocument();
  });

  it('renders the authorized user listing link', () => {
    render(<AdminUserDetails user={user} canListUsers />);

    expect(screen.getByRole('link', { name: 'All users' })).toHaveAttribute('href', '/users');
  });

  it('does not expose listing navigation without permission', () => {
    render(<AdminUserDetails user={user} canListUsers={false} />);

    expect(screen.queryByRole('link', { name: 'All users' })).not.toBeInTheDocument();

    expect(screen.queryByRole('link', { name: 'Users' })).not.toBeInTheDocument();

    expect(
      screen.getByRole('link', {
        name: 'Back to overview',
      }),
    ).toHaveAttribute('href', '/');
  });

  it('does not expose role mutation controls', () => {
    render(<AdminUserDetails user={user} canListUsers />);

    expect(
      screen.queryByRole('button', {
        name: /assign role/i,
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: /revoke role/i,
      }),
    ).not.toBeInTheDocument();
  });
});

describe('User details responsive regression', () => {
  it('renders one profile instead of duplicate responsive markup', () => {
    render(<AdminUserDetails user={user} canListUsers />);

    expect(
      screen.getAllByRole('region', {
        name: 'User profile',
      }),
    ).toHaveLength(1);

    expect(
      screen.getAllByRole('heading', {
        name: user.displayName,
      }),
    ).toHaveLength(1);
  });

  it('renders account metadata and security sections', () => {
    render(<AdminUserDetails user={user} canListUsers />);

    expect(
      screen.getByRole('heading', {
        name: 'Account information',
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('heading', {
        name: 'Roles & permissions',
      }),
    ).toBeInTheDocument();

    expect(screen.getByText('Created at')).toBeInTheDocument();
    expect(screen.getByText('Last updated')).toBeInTheDocument();
    expect(screen.getByText('User ID')).toBeInTheDocument();
  });

  it('does not report a missing email address as verified', () => {
    render(
      <AdminUserDetails
        user={{
          ...user,
          email: null,
        }}
        canListUsers
      />,
    );

    expect(screen.getByText('No email address')).toBeInTheDocument();

    expect(screen.getByText('Not verified')).toBeInTheDocument();

    expect(screen.queryByText('Verified')).not.toBeInTheDocument();
  });

  it('preserves long account names and email addresses', () => {
    const displayName = 'A'.repeat(150);
    const email = 'a'.repeat(64) + '@example.com';

    render(
      <AdminUserDetails
        user={{
          ...user,
          displayName,
          email,
        }}
        canListUsers
      />,
    );

    expect(
      screen.getByRole('heading', {
        name: displayName,
      }),
    ).toBeInTheDocument();

    expect(screen.getAllByText(email)).toHaveLength(2);
  });

  it('protects super administrator accounts even when mutation flags are supplied', () => {
    render(
      <AdminUserDetails
        user={{
          ...user,
          roles: [
            {
              code: 'SUPER_ADMIN',
              name: 'Super Administrator',
            },
          ],
        }}
        canListUsers
        canAssignRoles
        canRevokeRoles
      />,
    );

    expect(screen.getByText('Protected account')).toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: 'Assign role',
      }),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: /^Revoke /,
      }),
    ).not.toBeInTheDocument();
  });

  it('displays role assignment without granting revoke access', () => {
    render(<AdminUserDetails user={user} canListUsers canAssignRoles canRevokeRoles={false} />);

    expect(screen.getByLabelText('Assign a new role')).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Assign role',
      }),
    ).toBeDisabled();

    expect(
      screen.queryByRole('button', {
        name: /^Revoke /,
      }),
    ).not.toBeInTheDocument();
  });

  it('displays revoke access without granting role assignment', () => {
    render(<AdminUserDetails user={user} canListUsers canAssignRoles={false} canRevokeRoles />);

    expect(screen.queryByLabelText('Assign a new role')).not.toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Revoke Student',
      }),
    ).toBeInTheDocument();
  });
});
