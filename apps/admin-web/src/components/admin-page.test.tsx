import { afterEach, describe, expect, it } from 'vitest';

import { cleanup, render, screen } from '@testing-library/react';

import { AdminPage } from './admin-page';
import { AdminPageHeader } from './admin-page-header';
import { AdminSection } from './admin-section';

afterEach(cleanup);

describe('Admin page composition', () => {
  it('renders the page heading and description', () => {
    render(<AdminPageHeader title="Curriculum" description="Manage academic content." />);

    expect(
      screen.getByRole('heading', {
        name: 'Curriculum',
        level: 1,
      }),
    ).toBeInTheDocument();

    expect(screen.getByText('Manage academic content.')).toBeInTheDocument();
  });

  it('renders page actions', () => {
    render(<AdminPageHeader title="Roles" actions={<button type="button">Refresh</button>} />);

    expect(screen.getByRole('button', { name: 'Refresh' })).toBeInTheDocument();
  });

  it('marks the final breadcrumb as current', () => {
    render(
      <AdminPageHeader
        title="Roles"
        breadcrumbs={[{ label: 'Workspace', href: '/' }, { label: 'Roles' }]}
      />,
    );

    expect(
      screen.getByText('Roles', {
        selector: '[aria-current="page"]',
      }),
    ).toBeInTheDocument();

    expect(screen.getByRole('link', { name: 'Workspace' })).toHaveAttribute('href', '/');
  });

  it('does not render empty breadcrumbs', () => {
    render(<AdminPageHeader title="Overview" />);

    expect(
      screen.queryByRole('navigation', {
        name: 'Breadcrumb',
      }),
    ).not.toBeInTheDocument();
  });

  it('supports bounded form layouts', () => {
    const { container } = render(
      <AdminPage width="form">
        <p>Form content</p>
      </AdminPage>,
    );

    expect(container.firstElementChild).toHaveClass('vv-form');
  });

  it('supports wide form layouts', () => {
    const { container } = render(
      <AdminPage width="wide-form">
        <p>Wide form content</p>
      </AdminPage>,
    );

    expect(container.firstElementChild).toHaveClass('vv-form-wide');
  });

  it('renders accessible section headings', () => {
    render(
      <AdminSection title="Permissions">
        <p>Permission content</p>
      </AdminSection>,
    );

    expect(
      screen.getByRole('heading', {
        name: 'Permissions',
        level: 2,
      }),
    ).toBeInTheDocument();

    expect(screen.getByText('Permission content')).toBeInTheDocument();
  });
});
