import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fireEvent, render, screen } from '@testing-library/react';

import { EmailVerificationForm } from './email-verification-form';

const TOKEN = 'a'.repeat(43);

const PASSWORD = 'verified-owner-password-123';

describe('EmailVerificationForm', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();

    vi.stubGlobal('fetch', fetchMock);

    window.history.replaceState(
      null,

      '',

      `/verify-email#token=${TOKEN}`,
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();

    window.history.replaceState(
      null,

      '',

      '/',
    );
  });

  async function completeForm(confirmation = PASSWORD) {
    render(<EmailVerificationForm />);

    await screen.findByRole('heading', {
      name: 'Complete your account',
    });

    fireEvent.change(
      screen.getByLabelText('Full name'),

      {
        target: {
          value: 'Demo Learner',
        },
      },
    );

    fireEvent.change(
      screen.getByLabelText('Create password'),

      {
        target: {
          value: PASSWORD,
        },
      },
    );

    fireEvent.change(
      screen.getByLabelText('Confirm password'),

      {
        target: {
          value: confirmation,
        },
      },
    );

    fireEvent.click(screen.getByRole('checkbox'));

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Activate account',
      }),
    );
  }

  it('does not consume the token automatically', async () => {
    render(<EmailVerificationForm />);

    await screen.findByRole('heading', {
      name: 'Complete your account',
    });

    expect(fetchMock).not.toHaveBeenCalled();

    expect(window.location.hash).toBe('');
  });

  it('rejects a missing verification token', async () => {
    window.history.replaceState(
      null,

      '',

      '/verify-email',
    );

    render(<EmailVerificationForm />);

    expect(
      await screen.findByRole('heading', {
        name: 'Verification link unavailable',
      }),
    ).toBeInTheDocument();
  });

  it('rejects mismatched passwords', async () => {
    await completeForm('different-password-123');

    expect(await screen.findByRole('alert')).toHaveTextContent('Passwords do not match');

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('submits the activation payload', async () => {
    fetchMock.mockResolvedValue(
      new Response(null, {
        status: 200,
      }),
    );

    await completeForm();

    await screen.findByRole('status');

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/verify-email',

      expect.objectContaining({
        method: 'POST',

        body: JSON.stringify({
          token: TOKEN,

          displayName: 'Demo Learner',

          password: PASSWORD,

          accountType: 'ADULT_LEARNER',

          adultConfirmed: true,
        }),
      }),
    );
  });

  it('displays successful account activation', async () => {
    fetchMock.mockResolvedValue(
      new Response(null, {
        status: 200,
      }),
    );

    await completeForm();

    expect(
      await screen.findByRole('heading', {
        name: 'Welcome to VidyaVerse',
      }),
    ).toBeInTheDocument();
  });

  it('handles activation errors', async () => {
    fetchMock.mockResolvedValue(
      new Response(null, {
        status: 400,
      }),
    );

    await completeForm();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Account setup could not be completed',
    );
  });
});
