import { cleanup, render, screen } from '@testing-library/react';

import { afterEach, describe, expect, it } from 'vitest';

import { BookOpen } from 'lucide-react';

import { ADMIN_PERMISSION } from '@/lib/auth/permissions';

import { DashboardStat } from './dashboard-stat';
import { DashboardQuickAccess } from './dashboard-quick-access';

afterEach(cleanup);

describe('DashboardStat', () => {
  it('displays the supplied statistic and description', () => {
    render(
      <DashboardStat
        label="Total curricula"
        value={30}
        description="Academic catalog records"
        icon={BookOpen}
      />,
    );

    expect(screen.getByText('Total curricula')).toBeTruthy();
    expect(screen.getByText('30')).toBeTruthy();
    expect(screen.getByText('Academic catalog records')).toBeTruthy();
  });

  it('displays zero without replacing it with a placeholder', () => {
    render(
      <DashboardStat
        label="Total curricula"
        value={0}
        description="Academic catalog records"
        icon={BookOpen}
      />,
    );

    expect(screen.getByText('0')).toBeTruthy();
  });

  it('formats large numeric values', () => {
    render(
      <DashboardStat
        label="Total curricula"
        value={100000}
        description="Academic catalog records"
        icon={BookOpen}
      />,
    );

    expect(screen.getByText((100000).toLocaleString('en-IN'))).toBeTruthy();
  });
});

describe('DashboardQuickAccess', () => {
  it('shows all authorized administration features', () => {
    render(
      <DashboardQuickAccess
        permissions={[
          ADMIN_PERMISSION.CURRICULUM_READ,
          ADMIN_PERMISSION.USER_LIST,
          ADMIN_PERMISSION.ROLE_READ,
          ADMIN_PERMISSION.PERMISSION_READ,
        ]}
      />,
    );

    expect(screen.getByRole('link', { name: /curriculum/i }).getAttribute('href')).toBe(
      '/curricula',
    );

    expect(screen.getByRole('link', { name: /users/i }).getAttribute('href')).toBe('/users');

    expect(screen.getByRole('link', { name: /^roles/i }).getAttribute('href')).toBe(
      '/access-management/roles',
    );

    expect(screen.getByRole('link', { name: /^permissions/i }).getAttribute('href')).toBe(
      '/access-management/permissions',
    );
  });

  it('hides administration features without permission', () => {
    render(<DashboardQuickAccess permissions={[ADMIN_PERMISSION.CURRICULUM_READ]} />);

    expect(screen.getAllByRole('link')).toHaveLength(1);

    expect(screen.queryByRole('link', { name: /users/i })).toBeNull();

    expect(screen.queryByRole('link', { name: /^roles/i })).toBeNull();

    expect(screen.queryByRole('link', { name: /^permissions/i })).toBeNull();
  });

  it('supports independent user management permission', () => {
    render(<DashboardQuickAccess permissions={[ADMIN_PERMISSION.USER_LIST]} />);

    expect(screen.getAllByRole('link')).toHaveLength(1);

    expect(screen.getByRole('link', { name: /users/i }).getAttribute('href')).toBe('/users');
  });

  it('does not render an empty quick-access section', () => {
    const { container } = render(<DashboardQuickAccess permissions={[]} />);

    expect(container.firstChild).toBeNull();
  });

  it('does not duplicate navigation for repeated permissions', () => {
    render(
      <DashboardQuickAccess
        permissions={[ADMIN_PERMISSION.CURRICULUM_READ, ADMIN_PERMISSION.CURRICULUM_READ]}
      />,
    );

    expect(screen.getAllByRole('link')).toHaveLength(1);
  });
});
