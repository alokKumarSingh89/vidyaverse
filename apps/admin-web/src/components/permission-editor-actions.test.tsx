import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { PermissionEditorActions } from './permission-editor-actions';

afterEach(cleanup);

function createProps(changeCount = 1) {
  return {
    changeCount,
    onReset: vi.fn(),
    onReview: vi.fn(),
  };
}

describe('Permission editor floating actions', () => {
  it('does not render without pending changes', () => {
    render(<PermissionEditorActions {...createProps(0)} />);

    expect(
      screen.queryByRole('region', {
        name: 'Permission change actions',
      }),
    ).toBeNull();
  });

  it('appears immediately after a permission changes', () => {
    const props = createProps(0);

    const { rerender } = render(<PermissionEditorActions {...props} />);

    rerender(<PermissionEditorActions {...props} changeCount={1} />);

    expect(
      screen.getByRole('button', {
        name: 'Review changes',
      }),
    ).toBeTruthy();

    expect(screen.getByRole('status').textContent).toBe('1 unsaved change');
  });

  it('renders directly under document.body', () => {
    render(<PermissionEditorActions {...createProps()} />);

    const panel = screen.getByRole('region', {
      name: 'Permission change actions',
    });

    expect(panel.parentElement).toBe(document.body);
  });

  it('updates the number of pending changes', () => {
    const props = createProps();

    const { rerender } = render(<PermissionEditorActions {...props} />);

    rerender(<PermissionEditorActions {...props} changeCount={3} />);

    expect(screen.getByRole('status').textContent).toBe('3 unsaved changes');
  });

  it('invokes the existing reset callback', () => {
    const props = createProps();

    render(<PermissionEditorActions {...props} />);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Reset',
      }),
    );

    expect(props.onReset).toHaveBeenCalledTimes(1);
  });

  it('invokes the existing review callback', () => {
    const props = createProps();

    render(<PermissionEditorActions {...props} />);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Review changes',
      }),
    );

    expect(props.onReview).toHaveBeenCalledTimes(1);
  });

  it('hides while security verification is active', () => {
    const props = createProps();

    const { rerender } = render(<PermissionEditorActions {...props} />);

    rerender(<PermissionEditorActions {...props} disabled />);

    expect(
      screen.queryByRole('button', {
        name: 'Review changes',
      }),
    ).toBeNull();

    rerender(<PermissionEditorActions {...props} />);

    expect(
      screen.getByRole('button', {
        name: 'Review changes',
      }),
    ).toBeTruthy();
  });

  it('disappears when all changes are reset', () => {
    const props = createProps(2);

    const { rerender } = render(<PermissionEditorActions {...props} />);

    rerender(<PermissionEditorActions {...props} changeCount={0} />);

    expect(
      screen.queryByRole('region', {
        name: 'Permission change actions',
      }),
    ).toBeNull();
  });
});

describe('Permission editor floating layout', () => {
  it('uses fixed viewport positioning', () => {
    render(<PermissionEditorActions {...createProps()} />);

    const panel = screen.getByRole('region', {
      name: 'Permission change actions',
    });

    expect(panel.classList.contains('fixed')).toBe(true);
    expect(panel.classList.contains('left-4')).toBe(true);
  });

  it('uses a constrained card width', () => {
    render(<PermissionEditorActions {...createProps()} />);

    const panel = screen.getByRole('region', {
      name: 'Permission change actions',
    });

    expect(panel.classList.contains('w-[360px]')).toBe(true);

    expect(panel.classList.contains('rounded-2xl')).toBe(true);

    expect(panel.classList.contains('bg-surface')).toBe(true);
  });

  it('supports expanded and collapsed workspace layouts', () => {
    render(<PermissionEditorActions {...createProps()} />);

    const panel = screen.getByRole('region', {
      name: 'Permission change actions',
    });

    expect(panel.className).toContain('--vv-sidebar-width');
    expect(panel.className).toContain('--vv-sidebar-collapsed-width');
    expect(panel.className).toContain('data-collapsed=true');
  });
});
