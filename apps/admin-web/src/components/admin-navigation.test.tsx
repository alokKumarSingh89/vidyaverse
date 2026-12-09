import { afterEach, describe, expect, it, vi } from 'vitest';

import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import { ADMIN_PERMISSION } from '@/lib/auth/permissions';

import { AdminNavigation } from './admin-navigation';

const navigation = vi.hoisted(() => ({
  pathname: '/curricula',
}));

vi.mock('next/navigation', () => ({
  usePathname: () => navigation.pathname,
}));

afterEach(() => {
  cleanup();
  navigation.pathname = '/curricula';
});

describe('AdminNavigation', () => {
  it('displays authorized workspace links', () => {
    render(<AdminNavigation permissions={[ADMIN_PERMISSION.CURRICULUM_READ]} />);

    expect(screen.getByRole('link', { name: 'Overview' })).toBeInTheDocument();

    expect(screen.getByRole('link', { name: 'Curriculum' })).toBeInTheDocument();
  });

  it('hides unauthorized links', () => {
    render(<AdminNavigation permissions={[ADMIN_PERMISSION.CURRICULUM_READ]} />);

    expect(screen.queryByRole('link', { name: 'Users' })).not.toBeInTheDocument();

    expect(screen.queryByRole('link', { name: 'Roles' })).not.toBeInTheDocument();
  });

  it('marks the current route', () => {
    render(<AdminNavigation permissions={[ADMIN_PERMISSION.CURRICULUM_READ]} />);

    expect(screen.getByRole('link', { name: 'Curriculum' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('recognizes nested routes', () => {
    navigation.pathname = '/access-management/roles/ADMIN/edit';

    render(<AdminNavigation permissions={[ADMIN_PERMISSION.ROLE_READ]} />);

    expect(screen.getByRole('link', { name: 'Roles' })).toHaveAttribute('aria-current', 'page');
  });

  it('preserves accessible labels when collapsed', () => {
    render(<AdminNavigation collapsed permissions={[ADMIN_PERMISSION.CURRICULUM_READ]} />);

    expect(screen.getByRole('link', { name: 'Curriculum' })).toHaveAttribute('title', 'Curriculum');

    expect(screen.queryByText('Curriculum')).not.toBeInTheDocument();
  });

  it('notifies the parent after navigation', () => {
    const onNavigate = vi.fn();

    render(
      <AdminNavigation permissions={[ADMIN_PERMISSION.CURRICULUM_READ]} onNavigate={onNavigate} />,
    );

    const link = screen.getByRole('link', {
      name: 'Curriculum',
    });

    link.addEventListener('click', (event) => event.preventDefault(), { once: true });

    fireEvent.click(link);

    expect(onNavigate).toHaveBeenCalledOnce();
  });

  it('does not render unauthorized navigation groups', () => {
    render(<AdminNavigation permissions={[]} />);

    expect(screen.queryAllByRole('link')).toHaveLength(0);

    expect(screen.queryByText('Access management')).not.toBeInTheDocument();
  });
});
