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

    expect(screen.getAllByText('Test Student')).toHaveLength(2);
    expect(screen.getAllByText('student@example.com')).toHaveLength(2);
    expect(screen.getAllByText('Student')).toHaveLength(2);
    expect(screen.getAllByText('ACTIVE')).toHaveLength(2);
  });

  it('renders the authorized details link', () => {
    render(<AdminUserTable users={[user]} canReadDetails />);

    const links = screen.getAllByRole('link', {
      name: 'View Test Student',
    });

    expect(links).toHaveLength(2);

    for (const link of links) {
      expect(link).toHaveAttribute('href', `/users/${user.id}`);
    }
  });

  it('hides details links without permission', () => {
    render(<AdminUserTable users={[user]} canReadDetails={false} />);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();

    expect(screen.getAllByText('Restricted')).toHaveLength(2);
  });

  it('handles accounts without assigned roles', () => {
    render(<AdminUserTable users={[{ ...user, roles: [] }]} canReadDetails />);

    expect(screen.getAllByText('No roles')).toHaveLength(2);
  });

  it('handles accounts without an email address', () => {
    render(<AdminUserTable users={[{ ...user, email: null }]} canReadDetails />);

    expect(screen.getAllByText('No email')).toHaveLength(2);
  });
});
