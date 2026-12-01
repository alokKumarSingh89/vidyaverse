import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { RegistrationForm } from './registration-form';

function fillForm() {
  fireEvent.change(screen.getByLabelText('Full name'), {
    target: {
      value: 'Demo Learner',
    },
  });

  fireEvent.change(screen.getByLabelText('Email address'), {
    target: {
      value: 'learner@example.com',
    },
  });

  fireEvent.change(
    screen.getByLabelText('Password', {
      exact: true,
    }),
    {
      target: {
        value: 'learning-is-a-journey',
      },
    },
  );

  fireEvent.click(screen.getByRole('checkbox'));
}

describe('RegistrationForm', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders the registration form', () => {
    render(<RegistrationForm />);

    expect(
      screen.getByRole('heading', {
        name: 'Create your account',
      }),
    ).toBeInTheDocument();

    expect(screen.getByLabelText('Email address')).toBeInTheDocument();
  });

  it('toggles password visibility', () => {
    render(<RegistrationForm />);

    const input = screen.getByLabelText('Password', { exact: true });

    expect(input).toHaveAttribute('type', 'password');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Show password',
      }),
    );

    expect(input).toHaveAttribute('type', 'text');
  });

  it('submits valid registration details', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 202,
      }),
    );

    vi.stubGlobal('fetch', fetchMock);

    render(<RegistrationForm />);

    fillForm();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Create account',
      }),
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Registration received',
      }),
    ).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/register',

      expect.objectContaining({
        method: 'POST',

        body: JSON.stringify({
          displayName: 'Demo Learner',

          email: 'learner@example.com',

          password: 'learning-is-a-journey',

          accountType: 'ADULT_LEARNER',

          adultConfirmed: true,
        }),
      }),
    );
  });

  it('submits the selected parent account type', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(null, {
        status: 202,
      }),
    );

    vi.stubGlobal('fetch', fetchMock);

    render(<RegistrationForm />);

    fillForm();

    fireEvent.click(
      screen.getByRole('radio', {
        name: /Parent \/ Guardian/,
      }),
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Create account',
      }),
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalled();
    });

    const requestOptions = fetchMock.mock.calls[0][1];

    expect(JSON.parse(requestOptions.body).accountType).toBe('PARENT');
  });

  it('displays a safe error when registration fails', async () => {
    vi.stubGlobal(
      'fetch',

      vi.fn().mockResolvedValue(
        new Response(null, {
          status: 503,
        }),
      ),
    );

    render(<RegistrationForm />);

    fillForm();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Create account',
      }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Registration is temporarily unavailable',
    );
  });
});
