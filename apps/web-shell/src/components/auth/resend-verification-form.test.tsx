import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { ResendVerificationForm } from './resend-verification-form';

describe('ResendVerificationForm', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();

    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function submitForm() {
    render(<ResendVerificationForm />);

    fireEvent.change(
      screen.getByLabelText('Email address'),

      {
        target: {
          value: 'learner@example.com',
        },
      },
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Send verification email',
      }),
    );
  }

  it('renders the resend form', () => {
    render(<ResendVerificationForm />);

    expect(
      screen.getByRole('heading', {
        name: 'Verify your email',
      }),
    ).toBeInTheDocument();

    expect(screen.getByLabelText('Email address')).toBeInTheDocument();
  });

  it('submits the email to the BFF endpoint', async () => {
    fetchMock.mockResolvedValue(
      new Response(null, {
        status: 202,
      }),
    );

    submitForm();

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/auth/resend-verification',

        expect.objectContaining({
          method: 'POST',

          body: JSON.stringify({
            email: 'learner@example.com',
          }),
        }),
      );
    });

    expect(await screen.findByRole('status')).toBeInTheDocument();
  });

  it('shows a generic success response', async () => {
    fetchMock.mockResolvedValue(
      new Response(null, {
        status: 202,
      }),
    );

    submitForm();

    expect(
      await screen.findByRole('heading', {
        name: 'Check your inbox',
      }),
    ).toBeInTheDocument();

    expect(screen.getByRole('status')).toHaveTextContent('If your account requires verification');
  });

  it('disables submission during cooldown', async () => {
    fetchMock.mockResolvedValue(
      new Response(null, {
        status: 202,
      }),
    );

    submitForm();

    const button = await screen.findByRole('button', {
      name: /Resend available in/,
    });

    expect(button).toBeDisabled();
  });

  it('handles HTTP 429 with Retry-After', async () => {
    fetchMock.mockResolvedValue(
      new Response(null, {
        status: 429,

        headers: {
          'Retry-After': '120',
        },
      }),
    );

    submitForm();

    expect(await screen.findByRole('alert')).toHaveTextContent('Too many requests');

    expect(
      screen.getByRole('button', {
        name: /Resend available in/,
      }),
    ).toBeDisabled();
  });

  it('allows retry after service failure', async () => {
    fetchMock.mockResolvedValue(
      new Response(null, {
        status: 503,
      }),
    );

    submitForm();

    expect(await screen.findByRole('alert')).toHaveTextContent('temporarily unavailable');

    expect(
      screen.getByRole('button', {
        name: 'Send verification email',
      }),
    ).toBeEnabled();
  });

  it('handles network errors', async () => {
    fetchMock.mockRejectedValue(new Error('Network unavailable'));

    submitForm();

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to connect');
  });
});
