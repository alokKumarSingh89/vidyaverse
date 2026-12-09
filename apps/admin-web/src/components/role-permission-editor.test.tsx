import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

import { RolePermissionEditor } from './role-permission-editor';

Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
  configurable: true,
  value(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  },
});

Object.defineProperty(HTMLDialogElement.prototype, 'close', {
  configurable: true,
  value(this: HTMLDialogElement) {
    this.removeAttribute('open');
  },
});

const permissions = [
  {
    code: 'curriculum.read',
    name: 'View curricula',
    description: null,
  },
  {
    code: 'curriculum.create',
    name: 'Create curricula',
    description: null,
  },
];

function renderEditor() {
  return render(
    <RolePermissionEditor
      roleCode="ADMIN"
      roleName="Administrator"
      permissions={permissions}
      grantedPermissions={['curriculum.read']}
    />,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Role permission editor', () => {
  it('displays the current role', () => {
    renderEditor();

    expect(screen.getByText('Edit Administrator permissions')).toBeTruthy();
  });

  it('disables review when no permissions have changed', () => {
    renderEditor();

    const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Review changes' });

    expect(button.disabled).toBe(true);
  });

  it('shows granted permissions as selected', () => {
    renderEditor();

    const checkbox = screen.getByRole<HTMLInputElement>('checkbox', { name: /View curricula/ });

    expect(checkbox.checked).toBe(true);
  });

  it('allows selecting an additional permission', () => {
    renderEditor();

    const checkbox = screen.getByRole<HTMLInputElement>('checkbox', { name: /Create curricula/ });

    fireEvent.click(checkbox);

    expect(checkbox.checked).toBe(true);
  });

  it('filters permissions by search', () => {
    renderEditor();

    fireEvent.change(screen.getByRole('searchbox', { name: 'Search permissions' }), {
      target: { value: 'create' },
    });

    expect(screen.queryByRole('checkbox', { name: /View curricula/ })).toBeNull();

    expect(screen.getByRole('checkbox', { name: /Create curricula/ })).toBeTruthy();
  });

  it('resets permission changes', () => {
    renderEditor();

    const checkbox = screen.getByRole<HTMLInputElement>('checkbox', { name: /Create curricula/ });

    fireEvent.click(checkbox);

    fireEvent.click(screen.getByRole('button', { name: 'Reset changes' }));

    expect(checkbox.checked).toBe(false);
  });

  it('reviews changes before requesting a password', () => {
    renderEditor();

    fireEvent.click(screen.getByRole('checkbox', { name: /Create curricula/ }));

    fireEvent.click(screen.getByRole('button', { name: 'Review changes' }));

    expect(screen.getByText('Review permission changes')).toBeTruthy();

    expect(screen.queryByLabelText('Current password')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Verify identity' }));

    expect(screen.getByLabelText('Current password')).toBeTruthy();
  });

  it('requires OTP after password verification', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        challengeId: '11111111-1111-4111-8111-111111111111',
        expiresAt: new Date(Date.now() + 300000).toISOString(),
      }),
    });

    vi.stubGlobal('fetch', fetchMock);

    renderEditor();

    fireEvent.click(screen.getByRole('checkbox', { name: /Create curricula/ }));

    fireEvent.click(screen.getByRole('button', { name: 'Review changes' }));

    fireEvent.click(screen.getByRole('button', { name: 'Verify identity' }));

    fireEvent.change(screen.getByLabelText('Current password'), {
      target: { value: 'test-password' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Send verification code' }));

    expect(await screen.findByRole('group', { name: 'Verification code' })).toBeTruthy();

    expect(fetchMock).toHaveBeenCalledOnce();

    expect(screen.queryByLabelText('Current password')).toBeNull();
  });
});

describe('Permission verification modal', () => {
  it('keeps the permission editor visible during review', () => {
    renderEditor();

    fireEvent.click(screen.getByRole('checkbox', { name: /Create curricula/ }));

    fireEvent.click(screen.getByRole('button', { name: 'Review changes' }));

    expect(
      screen.getByRole('dialog', {
        name: 'Review permission changes',
      }),
    ).toBeTruthy();

    expect(screen.getByText('Edit Administrator permissions')).toBeTruthy();
  });

  it('preserves selected permissions when review is cancelled', () => {
    renderEditor();

    const checkbox = screen.getByRole<HTMLInputElement>('checkbox', { name: /Create curricula/ });

    fireEvent.click(checkbox);

    fireEvent.click(screen.getByRole('button', { name: 'Review changes' }));

    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));

    expect(checkbox.checked).toBe(true);
    expect(checkbox.disabled).toBe(false);
  });

  it('disables permission editing while verification is open', () => {
    renderEditor();

    const checkbox = screen.getByRole<HTMLInputElement>('checkbox', { name: /Create curricula/ });

    fireEvent.click(checkbox);

    fireEvent.click(screen.getByRole('button', { name: 'Review changes' }));

    expect(checkbox.disabled).toBe(true);
  });

  it('does not request verification when review is cancelled', () => {
    const fetchMock = vi.fn();

    vi.stubGlobal('fetch', fetchMock);

    renderEditor();

    fireEvent.click(screen.getByRole('checkbox', { name: /Create curricula/ }));

    fireEvent.click(screen.getByRole('button', { name: 'Review changes' }));

    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
