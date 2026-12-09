import { cleanup, render, screen, within } from '@testing-library/react';

import { afterEach, describe, expect, it } from 'vitest';

import type { PermissionCatalogItem } from '@/lib/auth/authorization-catalog.types';

import { AdminPermissionsCatalog } from './admin-permissions-catalog';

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
    name: 'Read curriculum',
    description: 'Read curriculum content.',
  },
  {
    id: '44444444-4444-4444-8444-444444444444',
    code: 'curriculum.create',
    name: 'Create curriculum',
    description: null,
  },
];

function getStatistic(label: string): string | null {
  const statistics = screen.getByLabelText('Permission catalog statistics');

  const term = within(statistics).getByText(label, {
    selector: 'dt',
  });

  return term.parentElement?.querySelector('dd')?.textContent ?? null;
}

afterEach(cleanup);

describe('Admin permissions catalog', () => {
  it('renders the page heading', () => {
    render(<AdminPermissionsCatalog permissions={permissions} search="" />);

    expect(
      screen.getByRole('heading', {
        name: 'Permissions',
        level: 1,
      }),
    ).toBeTruthy();
  });

  it('displays the actual registered permission count', () => {
    render(<AdminPermissionsCatalog permissions={permissions} search="" />);

    expect(getStatistic('Registered permissions')).toBe('4');
  });

  it('displays the actual permission group count', () => {
    render(<AdminPermissionsCatalog permissions={permissions} search="" />);

    expect(getStatistic('Permission groups')).toBe('2');
  });

  it('displays all permissions without a search', () => {
    render(<AdminPermissionsCatalog permissions={permissions} search="" />);

    expect(getStatistic('Matching permissions')).toBe('4');

    expect(screen.getAllByRole('listitem')).toHaveLength(4);
  });

  it('filters permissions by registered code', () => {
    render(<AdminPermissionsCatalog permissions={permissions} search="identity.role.read" />);

    expect(getStatistic('Matching permissions')).toBe('1');

    expect(screen.getByText('identity.role.read')).toBeTruthy();

    expect(screen.queryByText('curriculum.read')).toBeNull();
  });

  it('filters permissions by registered name', () => {
    render(<AdminPermissionsCatalog permissions={permissions} search="Create curriculum" />);

    expect(getStatistic('Matching permissions')).toBe('1');

    expect(screen.getByText('curriculum.create')).toBeTruthy();
  });

  it('preserves total counts when filtering', () => {
    render(<AdminPermissionsCatalog permissions={permissions} search="identity" />);

    expect(getStatistic('Registered permissions')).toBe('4');

    expect(getStatistic('Permission groups')).toBe('2');

    expect(getStatistic('Matching permissions')).toBe('2');
  });

  it('preserves the server-side GET search contract', () => {
    render(<AdminPermissionsCatalog permissions={permissions} search="curriculum" />);

    const form = screen.getByRole('form', {
      name: 'Search catalog',
    }) as HTMLFormElement;

    expect(form.method).toBe('get');

    expect(form.getAttribute('action')).toBe('/access-management/permissions');

    expect(new FormData(form).get('search')).toBe('curriculum');
  });

  it('provides an empty search result and reset action', () => {
    render(<AdminPermissionsCatalog permissions={permissions} search="unknown-permission" />);

    expect(getStatistic('Matching permissions')).toBe('0');

    expect(
      screen.getByRole('heading', {
        name: 'No permissions found',
      }),
    ).toBeTruthy();

    expect(
      screen
        .getByRole('link', {
          name: 'Reset search',
        })
        .getAttribute('href'),
    ).toBe('/access-management/permissions');
  });

  it('handles an empty registered catalog', () => {
    render(<AdminPermissionsCatalog permissions={[]} search="" />);

    expect(getStatistic('Registered permissions')).toBe('0');

    expect(getStatistic('Permission groups')).toBe('0');

    expect(getStatistic('Matching permissions')).toBe('0');

    expect(
      screen.getByRole('heading', {
        name: 'No registered permissions',
      }),
    ).toBeTruthy();

    expect(
      screen.queryByRole('link', {
        name: 'Reset search',
      }),
    ).toBeNull();
  });

  it('does not introduce assignment indicators or mutation controls', () => {
    render(<AdminPermissionsCatalog permissions={permissions} search="" />);

    expect(
      screen.queryByText('Assigned', {
        exact: true,
      }),
    ).toBeNull();

    expect(
      screen.queryByRole('button', {
        name: /assign|revoke|edit permissions/i,
      }),
    ).toBeNull();

    expect(
      screen.queryByRole('link', {
        name: 'Edit permissions',
      }),
    ).toBeNull();
  });

  it('preserves long permission names and codes', () => {
    const longPermission: PermissionCatalogItem = {
      ...permissions[0]!,
      name: 'Long permission name '.repeat(8).trim(),
      code: 'identity.' + 'permission'.repeat(10),
    };

    render(<AdminPermissionsCatalog permissions={[longPermission]} search="" />);

    expect(screen.getByText(longPermission.name)).toBeTruthy();

    expect(screen.getByText(longPermission.code)).toBeTruthy();
  });
});
