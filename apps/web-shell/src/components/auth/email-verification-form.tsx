'use client';

import { useEffect, useRef, useState } from 'react';

import type { FormEvent } from 'react';

import Link from 'next/link';

import {
  CheckCircle2,
  CircleAlert,
  Eye,
  EyeOff,
  GraduationCap,
  LoaderCircle,
  ShieldCheck,
  Users,
} from 'lucide-react';

type AccountType = 'ADULT_LEARNER' | 'PARENT';

type FormStatus = 'loading' | 'ready' | 'submitting' | 'verified' | 'invalid' | 'error';

const INPUT_CLASS =
  'h-12 w-full rounded-xl border border-line bg-surface px-4 text-sm text-heading outline-none focus:border-primary focus:ring-4 focus:ring-primary/10';

export function EmailVerificationForm() {
  const tokenRef = useRef<string | null>(null);

  const submitting = useRef(false);

  const [status, setStatus] = useState<FormStatus>('loading');

  const [displayName, setDisplayName] = useState('');

  const [password, setPassword] = useState('');

  const [confirmPassword, setConfirmPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);

  const [accountType, setAccountType] = useState<AccountType>('ADULT_LEARNER');

  const [adultConfirmed, setAdultConfirmed] = useState(false);

  const [message, setMessage] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));

    const token = params.get('token') ?? tokenRef.current;

    window.history.replaceState(
      window.history.state,

      '',

      window.location.pathname + window.location.search,
    );

    if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
      setStatus('invalid');

      return;
    }

    tokenRef.current = token;

    setStatus('ready');
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submitting.current) {
      return;
    }

    const token = tokenRef.current;

    if (!token) {
      setStatus('invalid');

      return;
    }

    const passwordLength = Array.from(password).length;

    if (passwordLength < 15 || passwordLength > 128) {
      setStatus('error');

      setMessage('Password must contain 15–128 characters.');

      return;
    }

    if (password !== confirmPassword) {
      setStatus('error');

      setMessage('Passwords do not match.');

      return;
    }

    if (displayName.trim().length < 2 || !adultConfirmed) {
      setStatus('error');

      setMessage('Please complete all required information.');

      return;
    }

    submitting.current = true;

    setStatus('submitting');

    setMessage('');

    try {
      const response = await fetch(
        '/api/auth/verify-email',

        {
          method: 'POST',

          headers: {
            'Content-Type': 'application/json',
          },

          body: JSON.stringify({
            token,

            displayName: displayName.trim(),

            password,

            accountType,

            adultConfirmed,
          }),

          signal: AbortSignal.timeout(15_000),
        },
      );

      if (response.status === 200) {
        tokenRef.current = null;

        setPassword('');

        setConfirmPassword('');

        setStatus('verified');

        return;
      }

      setStatus('error');

      if (response.status === 400) {
        setMessage(
          'Account setup could not be completed. Check your details or request a new verification link.',
        );
      } else if (response.status === 429) {
        setMessage('Too many attempts. Please try again later.');
      } else {
        setMessage('Account setup is temporarily unavailable.');
      }
    } catch {
      setStatus('error');

      setMessage('Unable to connect. Please try again.');
    } finally {
      submitting.current = false;
    }
  }

  if (status === 'loading') {
    return (
      <div role="status" className="flex justify-center text-primary">
        <LoaderCircle className="h-8 w-8 animate-spin" />

        <span className="sr-only">Loading account setup</span>
      </div>
    );
  }

  if (status === 'invalid') {
    return (
      <div className="mx-auto max-w-md text-center">
        <CircleAlert className="mx-auto mb-5 h-12 w-12 text-warning" />

        <h1 className="text-2xl font-semibold text-heading">Verification link unavailable</h1>

        <p className="mt-3 text-sm leading-6 text-muted">
          Please open the original verification email or request a new link.
        </p>

        <Link
          href="/resend-verification"
          className="mt-6 inline-flex rounded-xl bg-primary px-5 py-3 text-sm font-medium text-white"
        >
          Request another link
        </Link>
      </div>
    );
  }

  if (status === 'verified') {
    return (
      <div className="mx-auto max-w-md text-center">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-success-soft text-success">
          <CheckCircle2 className="h-8 w-8" />
        </div>

        <h1 className="text-3xl font-semibold text-heading">Welcome to VidyaVerse</h1>

        <p role="status" className="mt-4 text-sm leading-6 text-muted">
          Your email has been verified and your account has been activated successfully.
        </p>

        <Link
          href="/"
          className="mt-8 inline-flex rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-white"
        >
          Explore VidyaVerse
        </Link>
      </div>
    );
  }

  const isSubmitting = status === 'submitting';

  return (
    <div className="mx-auto w-full max-w-md">
      <div className="mb-8 flex items-center gap-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-success-soft text-success">
          <CheckCircle2 className="h-5 w-5" />
        </span>

        <div className="h-px flex-1 bg-primary" />

        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">
          2
        </span>
      </div>

      <h1 className="text-3xl font-semibold tracking-tight text-heading">Complete your account</h1>

      <p className="mt-3 text-sm leading-6 text-muted">
        Set up your profile and create a secure password to begin your learning journey.
      </p>

      <form onSubmit={handleSubmit} className="mt-7 space-y-5">
        <fieldset disabled={isSubmitting} className="space-y-5">
          <legend className="sr-only">Account information</legend>

          <div className="space-y-2">
            <label htmlFor="display-name" className="text-sm font-medium text-heading">
              Full name
            </label>

            <input
              id="display-name"
              autoComplete="name"
              required
              minLength={2}
              maxLength={150}
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              placeholder="Your full name"
              className={INPUT_CLASS}
            />
          </div>

          <fieldset>
            <legend className="mb-3 text-sm font-medium text-heading">
              Choose your account type
            </legend>

            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  {
                    value: 'ADULT_LEARNER',
                    label: 'Adult learner',
                    Icon: GraduationCap,
                  },
                  {
                    value: 'PARENT',
                    label: 'Parent / Guardian',
                    Icon: Users,
                  },
                ] as const
              ).map(({ value, label, Icon }) => (
                <label
                  key={value}
                  className={[
                    'relative flex cursor-pointer flex-col gap-3 rounded-xl border p-4',
                    accountType === value
                      ? 'border-primary bg-primary-soft text-primary'
                      : 'border-line text-body',
                  ].join(' ')}
                >
                  <input
                    type="radio"
                    name="account-type"
                    value={value}
                    checked={accountType === value}
                    onChange={() => setAccountType(value)}
                    className="accent-primary"
                  />

                  <Icon className="h-6 w-6" />

                  <span className="text-sm font-medium">{label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="space-y-2">
            <label htmlFor="new-password" className="text-sm font-medium text-heading">
              Create password
            </label>

            <div className="relative">
              <input
                id="new-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className={`${INPUT_CLASS} pr-12`}
              />

              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((previous) => !previous)}
                className="absolute inset-y-0 right-0 flex items-center px-4 text-muted"
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>

            <p className="text-xs text-muted">
              Use a unique password or passphrase containing 15–128 characters.
            </p>
          </div>

          <div className="space-y-2">
            <label htmlFor="confirm-password" className="text-sm font-medium text-heading">
              Confirm password
            </label>

            <input
              id="confirm-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <label className="flex items-start gap-3 text-sm leading-6 text-body">
            <input
              type="checkbox"
              required
              checked={adultConfirmed}
              onChange={(event) => setAdultConfirmed(event.target.checked)}
              className="mt-1 h-4 w-4 shrink-0 accent-primary"
            />
            I confirm that I am 18 years of age or older.
          </label>
        </fieldset>

        {message && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl bg-danger-soft p-4 text-sm text-danger"
          >
            <CircleAlert className="h-5 w-5 shrink-0" />

            {message}
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <LoaderCircle className="h-4 w-4 animate-spin" />
              Activating account...
            </>
          ) : (
            <>
              <ShieldCheck className="h-5 w-5" />
              Activate account
            </>
          )}
        </button>
      </form>

      <div className="mt-6 text-center">
        <Link href="/resend-verification" className="text-sm font-medium text-primary">
          Request a new verification link
        </Link>
      </div>
    </div>
  );
}
