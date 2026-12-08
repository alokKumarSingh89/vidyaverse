import { describe, expect, it } from 'vitest';

import { render, screen } from '@testing-library/react';

import type { AdminUserSummary } from '@/lib/auth/admin-user.types';

import { AdminUserTable } from './admin-user-table';

const user: AdminUserSummary = {
  id: '123e4567-e89b-42d3-a456-426614174000',
  email: 'student@example.com',
  displayName: 'Test Student',
  status: 'ACTIVE',
  emailVerifiedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  roles: [
    {
      code: 'STUDENT',
      name: 'Student',
    },
  ],
};

describe('AdminUserTable', () => {
  it('renders an empty state', () => {
    render(<AdminUserTable users={[]} canReadDetails={false} />);

    expect(screen.getByText('No users found')).toBeInTheDocument();
  });

  it('renders user identity and role information', () => {
    render(<AdminUserTable users={[user]} canReadDetails />);

    expect(screen.getByText('Test Student')).toBeInTheDocument();
    expect(screen.getByText('student@example.com')).toBeInTheDocument();
    expect(screen.getByText('Student')).toBeInTheDocument();
    expect(screen.getByText('ACTIVE')).toBeInTheDocument();
  });

  it('renders the authorized details link', () => {
    render(<AdminUserTable users={[user]} canReadDetails />);

    expect(
      screen.getByRole('link', {
        name: 'View Test Student',
      }),
    ).toHaveAttribute('href', `/users/${user.id}`);
  });

  it('hides details links without permission', () => {
    render(<AdminUserTable users={[user]} canReadDetails={false} />);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();

    expect(screen.getByText('Restricted')).toBeInTheDocument();
  });

  it('handles accounts without assigned roles', () => {
    render(<AdminUserTable users={[{ ...user, roles: [] }]} canReadDetails />);

    expect(screen.getByText('No roles')).toBeInTheDocument();
  });

  it('handles accounts without an email address', () => {
    render(<AdminUserTable users={[{ ...user, email: null }]} canReadDetails />);

    expect(screen.getByText('No email')).toBeInTheDocument();
  });
});
