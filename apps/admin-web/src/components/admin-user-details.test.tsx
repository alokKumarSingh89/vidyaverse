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
