import { fireEvent, render, screen } from '@testing-library/react';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { EmailVerificationForm } from './email-verification-form';

const token = 'a'.repeat(43);

function setVerificationUrl() {
  window.history.replaceState(
    {},

    '',

    `/verify-email#token=${token}`,
  );
}

describe('EmailVerificationForm', () => {
  afterEach(() => {
    vi.unstubAllGlobals();

    window.history.replaceState({}, '', '/');
  });

  it('renders the verification page', async () => {
    setVerificationUrl();

    render(<EmailVerificationForm />);

    expect(
      await screen.findByRole('heading', {
        name: 'Verify your email',
      }),
    ).toBeInTheDocument();
  });

  it('does not automatically consume the token', async () => {
    setVerificationUrl();

    const fetchMock = vi.fn();

    vi.stubGlobal('fetch', fetchMock);

    render(<EmailVerificationForm />);

    await screen.findByRole('button', {
      name: 'Verify email address',
    });

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('removes the token from the URL', async () => {
    setVerificationUrl();

    render(<EmailVerificationForm />);

    await screen.findByRole('button', {
      name: 'Verify email address',
    });

    expect(window.location.hash).toBe('');
  });

  it('verifies the email after confirmation', async () => {
    setVerificationUrl();

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 200,
      }),
    );

    vi.stubGlobal('fetch', fetchMock);

    render(<EmailVerificationForm />);

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Verify email address',
      }),
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Email verified',
      }),
    ).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/verify-email',

      expect.objectContaining({
        method: 'POST',

        body: JSON.stringify({
          token,
        }),
      }),
    );
  });

  it('handles invalid verification links', async () => {
    setVerificationUrl();

    vi.stubGlobal(
      'fetch',

      vi.fn().mockResolvedValue(
        new Response(null, {
          status: 400,
        }),
      ),
    );

    render(<EmailVerificationForm />);

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Verify email address',
      }),
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Verification link unavailable',
      }),
    ).toBeInTheDocument();
  });

  it('handles a temporary server failure', async () => {
    setVerificationUrl();

    vi.stubGlobal(
      'fetch',

      vi.fn().mockResolvedValue(
        new Response(null, {
          status: 503,
        }),
      ),
    );

    render(<EmailVerificationForm />);

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Verify email address',
      }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to confirm verification');
  });
});
