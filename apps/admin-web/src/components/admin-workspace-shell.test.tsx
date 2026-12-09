import { afterEach, describe, expect, it, vi } from 'vitest';

import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

import { ADMIN_PERMISSION } from '@/lib/auth/permissions';

import { AdminWorkspaceShell } from './admin-workspace-shell';

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
}));

vi.mock('./admin-mobile-navigation', () => ({
  AdminMobileNavigation: () => <button type="button">Open navigation</button>,
}));

afterEach(cleanup);

function renderWorkspace() {
  return render(
    <AdminWorkspaceShell permissions={[ADMIN_PERMISSION.CURRICULUM_READ]}>
      <h1>Workspace content</h1>
    </AdminWorkspaceShell>,
  );
}

describe('AdminWorkspaceShell', () => {
  it('renders workspace content', () => {
    renderWorkspace();

    expect(
      screen.getByRole('heading', {
        name: 'Workspace content',
      }),
    ).toBeInTheDocument();
  });

  it('provides a main content landmark', () => {
    renderWorkspace();

    expect(screen.getByRole('main')).toHaveAttribute('id', 'workspace-content');
  });

  it('provides keyboard skip navigation', () => {
    renderWorkspace();

    expect(
      screen.getByRole('link', {
        name: 'Skip to main content',
      }),
    ).toHaveAttribute('href', '#workspace-content');
  });

  it('starts with the sidebar expanded', () => {
    renderWorkspace();

    expect(
      screen.getByRole('button', {
        name: 'Collapse sidebar',
      }),
    ).toHaveAttribute('aria-expanded', 'true');
  });

  it('collapses the sidebar', () => {
    const { container } = renderWorkspace();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Collapse sidebar',
      }),
    );

    expect(container.querySelector('.admin-workspace')).toHaveAttribute('data-collapsed', 'true');

    expect(
      screen.getByRole('button', {
        name: 'Expand sidebar',
      }),
    ).toBeInTheDocument();
  });

  it('expands a collapsed sidebar', () => {
    const { container } = renderWorkspace();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Collapse sidebar',
      }),
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Expand sidebar',
      }),
    );

    expect(container.querySelector('.admin-workspace')).toHaveAttribute('data-collapsed', 'false');
  });

  it('preserves authorized navigation when collapsed', () => {
    renderWorkspace();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Collapse sidebar',
      }),
    );

    const sidebar = screen.getByRole('complementary', {
      name: 'Administration sidebar',
    });

    expect(
      within(sidebar).getByRole('link', {
        name: 'Curriculum',
      }),
    ).toBeInTheDocument();
  });

  it('does not expose unauthorized navigation', () => {
    renderWorkspace();

    expect(
      screen.queryByRole('link', {
        name: 'Roles',
      }),
    ).not.toBeInTheDocument();
  });

  it('preserves the sign-out action', () => {
    renderWorkspace();

    expect(
      screen.getByRole('button', {
        name: 'Sign out',
      }),
    ).toBeInTheDocument();
  });
});
