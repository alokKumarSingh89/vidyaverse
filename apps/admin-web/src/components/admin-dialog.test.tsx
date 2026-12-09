import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AdminDialog } from './admin-dialog';

beforeEach(() => {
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
});

afterEach(() => {
  cleanup();
  document.body.style.overflow = '';
});

describe('AdminDialog', () => {
  it('opens a native modal', () => {
    render(
      <AdminDialog open title="Confirm your identity" onClose={vi.fn()}>
        Verification content
      </AdminDialog>,
    );

    const dialog = screen.getByRole<HTMLDialogElement>('dialog');

    expect(dialog.open).toBe(true);
    expect(dialog.classList.contains('vv-dialog')).toBe(true);
  });

  it('remains closed when open is false', () => {
    const { container } = render(
      <AdminDialog open={false} title="Verification" onClose={vi.fn()}>
        Content
      </AdminDialog>,
    );

    expect(container.querySelector('dialog')?.open).toBe(false);
  });

  it('locks background scrolling', () => {
    render(
      <AdminDialog open title="Verification" onClose={vi.fn()}>
        Content
      </AdminDialog>,
    );

    expect(document.body.style.overflow).toBe('hidden');
  });

  it('restores scrolling after unmount', () => {
    document.body.style.overflow = 'auto';

    const { unmount } = render(
      <AdminDialog open title="Verification" onClose={vi.fn()}>
        Content
      </AdminDialog>,
    );

    unmount();

    expect(document.body.style.overflow).toBe('auto');
  });

  it('supports cancellation using the close button', () => {
    const onClose = vi.fn();

    render(
      <AdminDialog open title="Verification" onClose={onClose}>
        Content
      </AdminDialog>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));

    expect(onClose).toHaveBeenCalledOnce();
  });

  it('prevents closing while verification is pending', () => {
    const onClose = vi.fn();

    render(
      <AdminDialog open pending title="Verification" onClose={onClose}>
        Content
      </AdminDialog>,
    );

    const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Close dialog' });

    expect(button.disabled).toBe(true);

    fireEvent.click(button);

    expect(onClose).not.toHaveBeenCalled();
  });

  it('closes when the open prop becomes false', () => {
    const onClose = vi.fn();

    const { rerender, container } = render(
      <AdminDialog open title="Verification" onClose={onClose}>
        Content
      </AdminDialog>,
    );

    rerender(
      <AdminDialog open={false} title="Verification" onClose={onClose}>
        Content
      </AdminDialog>,
    );

    expect(container.querySelector('dialog')?.open).toBe(false);
  });

  it('preserves the open modal when the verification stage changes', () => {
    const onClose = vi.fn();

    const { rerender } = render(
      <AdminDialog open title="Confirm your identity" onClose={onClose}>
        Password
      </AdminDialog>,
    );

    const dialog = screen.getByRole('dialog');

    rerender(
      <AdminDialog open title="Verify your email" onClose={onClose}>
        OTP
      </AdminDialog>,
    );

    expect(screen.getByRole('dialog')).toBe(dialog);
    expect(screen.getByText('OTP')).toBeTruthy();
  });
});
