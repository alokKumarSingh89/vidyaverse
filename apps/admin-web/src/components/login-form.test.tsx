import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fireEvent, render, screen } from '@testing-library/react';

import { LoginForm } from './login-form';

describe('LoginForm', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function fillForm() {
    render(<LoginForm />);

    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'admin@example.com' },
    });

    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'test-password' },
    });
  }

  it('hides passwords by default', () => {
    render(<LoginForm />);

    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
  });

  it('supports password visibility', () => {
    render(<LoginForm />);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Show password',
      }),
    );

    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text');
  });

  it('displays rejected authentication', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      json: async () => ({
        message: 'Invalid email or password',
      }),
    });

    fillForm();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Sign in securely',
      }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/login',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          email: 'admin@example.com',
          password: 'test-password',
        }),
      }),
    );
  });

  it('handles network failures', async () => {
    fetchMock.mockRejectedValue(new Error('Network failure'));

    fillForm();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Sign in securely',
      }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to connect');
  });
});
