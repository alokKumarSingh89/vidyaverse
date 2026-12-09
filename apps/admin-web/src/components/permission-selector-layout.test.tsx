import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { PermissionSelector } from './permission-selector';

const permissions = [
  {
    code: 'curriculum.read',
    name: 'Read curriculum',
    description: 'Read curriculum content.',
  },
  {
    code: 'curriculum.create',
    name: 'Create curriculum',
    description: null,
  },
  {
    code: 'identity.role.read',
    name: 'Read roles',
    description: null,
  },
];

afterEach(cleanup);

describe('Permission selector responsive layout', () => {
  it('renders one checkbox per permission', () => {
    render(
      <PermissionSelector
        permissions={permissions}
        selected={['curriculum.read']}
        original={['curriculum.read']}
        onToggle={vi.fn()}
      />,
    );

    expect(screen.getAllByRole('checkbox')).toHaveLength(3);
  });

  it('places checkbox and permission text in the same label', () => {
    render(
      <PermissionSelector
        permissions={permissions}
        selected={[]}
        original={[]}
        onToggle={vi.fn()}
      />,
    );

    const checkbox = screen.getByRole('checkbox', {
      name: /create curriculum/i,
    });

    const label = checkbox.closest('label');

    expect(label).not.toBeNull();

    expect(within(label!).getByText('Create curriculum')).toBeTruthy();

    expect(within(label!).getByText('curriculum.create')).toBeTruthy();
  });

  it('uses explicit grid columns for checkbox alignment', () => {
    render(
      <PermissionSelector
        permissions={permissions}
        selected={[]}
        original={[]}
        onToggle={vi.fn()}
      />,
    );

    for (const checkbox of screen.getAllByRole('checkbox')) {
      const label = checkbox.closest('label');

      expect(label?.classList.contains('grid')).toBe(true);

      expect(label?.classList.contains('grid-cols-[minmax(0,1fr)_24px]')).toBe(true);
    }
  });

  it('preserves permission selection callbacks', () => {
    const onToggle = vi.fn();

    render(
      <PermissionSelector
        permissions={permissions}
        selected={[]}
        original={[]}
        onToggle={onToggle}
      />,
    );

    fireEvent.click(
      screen.getByRole('checkbox', {
        name: /create curriculum/i,
      }),
    );

    expect(onToggle).toHaveBeenCalledTimes(1);

    expect(onToggle).toHaveBeenCalledWith('curriculum.create');
  });

  it('preserves the selected permission state', () => {
    render(
      <PermissionSelector
        permissions={permissions}
        selected={['curriculum.read']}
        original={['curriculum.read']}
        onToggle={vi.fn()}
      />,
    );

    const checkbox = screen.getByRole('checkbox', {
      name: /read curriculum/i,
    }) as HTMLInputElement;

    expect(checkbox.checked).toBe(true);
  });

  it('preserves added and removed indicators', () => {
    render(
      <PermissionSelector
        permissions={permissions}
        selected={['curriculum.create']}
        original={['curriculum.read']}
        onToggle={vi.fn()}
      />,
    );

    expect(screen.getByText('Added')).toBeTruthy();
    expect(screen.getByText('Removed')).toBeTruthy();
  });

  it('preserves permission search behavior', () => {
    render(
      <PermissionSelector
        permissions={permissions}
        selected={[]}
        original={[]}
        onToggle={vi.fn()}
      />,
    );

    fireEvent.change(
      screen.getByRole('searchbox', {
        name: 'Search permissions',
      }),
      {
        target: {
          value: 'curriculum.create',
        },
      },
    );

    expect(screen.getAllByRole('checkbox')).toHaveLength(1);

    expect(
      screen.getByRole('checkbox', {
        name: /create curriculum/i,
      }),
    ).toBeTruthy();
  });

  it('disables permission selection during verification', () => {
    const onToggle = vi.fn();

    render(
      <PermissionSelector
        permissions={permissions}
        selected={[]}
        original={[]}
        onToggle={onToggle}
        disabled
      />,
    );

    for (const element of screen.getAllByRole('checkbox')) {
      const checkbox = element as HTMLInputElement;

      expect(checkbox.disabled).toBe(true);

      fireEvent.click(checkbox);
    }

    expect(onToggle).not.toHaveBeenCalled();
  });
});
