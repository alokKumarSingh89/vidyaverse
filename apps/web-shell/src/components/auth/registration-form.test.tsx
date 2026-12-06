import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fireEvent, render, screen } from '@testing-library/react';

import { RegistrationForm } from './registration-form';

describe('RegistrationForm', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();

    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function submit() {
    render(<RegistrationForm />);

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
        name: 'Continue with email',
      }),
    );
  }

  it('does not request a password before verification', () => {
    render(<RegistrationForm />);

    expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument();
  });

  it('submits only the email address', async () => {
    fetchMock.mockResolvedValue(
      new Response(null, {
        status: 202,
      }),
    );

    submit();

    await screen.findByRole('status');

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/register',

      expect.objectContaining({
        method: 'POST',

        body: JSON.stringify({
          email: 'learner@example.com',
        }),
      }),
    );
  });

  it('shows the verification instructions', async () => {
    fetchMock.mockResolvedValue(
      new Response(null, {
        status: 202,
      }),
    );

    submit();

    expect(
      await screen.findByRole('heading', {
        name: 'Check your inbox',
      }),
    ).toBeInTheDocument();
  });

  it('handles rate limiting', async () => {
    fetchMock.mockResolvedValue(
      new Response(null, {
        status: 429,
      }),
    );

    submit();

    expect(await screen.findByRole('alert')).toHaveTextContent('Too many requests');
  });

  it('handles unavailable services', async () => {
    fetchMock.mockResolvedValue(
      new Response(null, {
        status: 503,
      }),
    );

    submit();

    expect(await screen.findByRole('alert')).toHaveTextContent('temporarily unavailable');
  });
});
