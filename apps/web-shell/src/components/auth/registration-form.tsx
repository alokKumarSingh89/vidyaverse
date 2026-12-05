'use client';

import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  LoaderCircle,
  UsersRound,
} from 'lucide-react';

import Link from 'next/link';

import { useRef, useState } from 'react';

import type { FormEvent } from 'react';

type AccountType = 'ADULT_LEARNER' | 'PARENT';

type SubmissionStatus = 'idle' | 'submitting' | 'success' | 'error';

const accountTypes = [
  {
    value: 'ADULT_LEARNER',
    title: 'Adult learner',
    description: 'Learn independently',
    Icon: GraduationCap,
  },
  {
    value: 'PARENT',
    title: 'Parent / Guardian',
    description: "Support your child's education",
    Icon: UsersRound,
  },
] as const;

const inputClassName =
  'mt-2 w-full rounded-xl border border-line-strong ' +
  'bg-surface px-4 py-3 text-sm text-heading ' +
  'placeholder:text-muted focus:border-primary ' +
  'focus:outline-none focus:ring-2 focus:ring-primary/15 ' +
  'disabled:opacity-60';

export function RegistrationForm() {
  const [accountType, setAccountType] = useState<AccountType>('ADULT_LEARNER');

  const [displayName, setDisplayName] = useState('');

  const [email, setEmail] = useState('');

  const [password, setPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);

  const [adultConfirmed, setAdultConfirmed] = useState(false);

  const [status, setStatus] = useState<SubmissionStatus>('idle');

  const [error, setError] = useState('');

  const submittingRef = useRef(false);

  const passwordLength = Array.from(password).length;

  const isSubmitting = status === 'submitting';

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submittingRef.current) {
      return;
    }

    setError('');

    const normalizedName = displayName.trim();

    const normalizedEmail = email.trim().toLowerCase();

    if (Array.from(normalizedName).length < 2 || Array.from(normalizedName).length > 150) {
      setError('Please enter a valid full name.');

      setStatus('error');

      return;
    }

    if (!normalizedEmail.includes('@') || normalizedEmail.length > 254) {
      setError('Please enter a valid email address.');

      setStatus('error');

      return;
    }

    if (passwordLength < 15 || passwordLength > 128) {
      setError('Your password must contain 15 to 128 characters.');

      setStatus('error');

      return;
    }

    if (!adultConfirmed) {
      setError('Please confirm that you are at least 18.');

      setStatus('error');

      return;
    }

    submittingRef.current = true;

    setStatus('submitting');

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json',
        },

        signal: AbortSignal.timeout(15000),

        body: JSON.stringify({
          displayName: normalizedName,

          email: normalizedEmail,

          password,

          accountType,

          adultConfirmed,
        }),
      });

      if (response.status !== 202) {
        const message =
          response.status === 400
            ? 'Please check your registration details.'
            : response.status === 429
              ? 'Too many requests. Please try again later.'
              : 'Registration is temporarily unavailable.';

        setError(message);

        setStatus('error');

        return;
      }

      setPassword('');

      setStatus('success');
    } catch {
      setError('Unable to confirm registration. Please try again.');

      setStatus('error');
    } finally {
      submittingRef.current = false;
    }
  }

  if (status === 'success') {
    return (
      <section aria-live="polite" className="text-center">
        <span className="mx-auto flex size-20 items-center justify-center rounded-full bg-success-soft text-success">
          <CheckCircle2 size={40} />
        </span>

        <h1 className="mt-6 text-3xl font-bold tracking-tight text-heading">
          Registration received
        </h1>

        <p className="mt-4 leading-relaxed text-muted">
          Your registration request has been received. Account verification is required before
          signing in.
        </p>

        <p className="mt-3 text-sm text-muted">
          If a new account was created, a verification email will be processed shortly. Check the
          local Mailpit inbox.
        </p>

        <Link
          href="/"
          className="mt-8 inline-flex w-full items-center justify-center rounded-xl bg-primary px-5 py-3.5 text-sm font-semibold text-white"
        >
          Return to home
        </Link>
        <Link
          href="/resend-verification"
          className="inline-flex items-center text-sm font-medium text-primary hover:text-primary-hover"
        >
          Request another verification email
        </Link>
      </section>
    );
  }

  return (
    <div>
      <p className="text-xs font-semibold tracking-widest text-primary uppercase">
        Your learning journey
      </p>

      <h1 className="mt-3 text-3xl font-bold tracking-tight text-heading sm:text-4xl">
        Create your account
      </h1>

      <p className="mt-3 text-sm leading-relaxed text-muted">
        Choose your account type to get started.
      </p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5" aria-busy={isSubmitting}>
        <fieldset disabled={isSubmitting}>
          <legend className="mb-3 text-sm font-semibold text-heading">Account type</legend>

          <div className="space-y-3">
            {accountTypes.map((item) => {
              const selected = accountType === item.value;

              return (
                <label
                  key={item.value}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition-colors ${
                    selected ? 'border-primary bg-primary-soft' : 'border-line bg-surface'
                  }`}
                >
                  <input
                    type="radio"
                    name="accountType"
                    value={item.value}
                    checked={selected}
                    onChange={() => setAccountType(item.value)}
                    className="size-4 accent-primary"
                  />

                  <item.Icon size={22} className="shrink-0 text-primary" />

                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-heading">{item.title}</span>

                    <span className="mt-1 block text-xs text-muted">{item.description}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div>
          <label htmlFor="displayName" className="text-sm font-semibold text-heading">
            Full name
          </label>

          <input
            id="displayName"
            autoComplete="name"
            required
            disabled={isSubmitting}
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            placeholder="Enter your full name"
            className={inputClassName}
          />
        </div>

        <div>
          <label htmlFor="email" className="text-sm font-semibold text-heading">
            Email address
          </label>

          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            disabled={isSubmitting}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@example.com"
            className={inputClassName}
          />
        </div>

        <div>
          <label htmlFor="password" className="text-sm font-semibold text-heading">
            Password
          </label>

          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              disabled={isSubmitting}
              value={password}
              aria-describedby="password-help"
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Create a password"
              className={`${inputClassName} pr-12`}
            />

            <button
              type="button"
              disabled={isSubmitting}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword((value) => !value)}
              className="absolute right-4 top-1/2 mt-1 -translate-y-1/2 text-muted"
            >
              {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>

          <p
            id="password-help"
            className={`mt-2 flex items-center gap-2 text-xs ${
              passwordLength >= 15 && passwordLength <= 128 ? 'text-success' : 'text-muted'
            }`}
          >
            <CheckCircle2 size={15} />
            Use 15–128 characters. A long passphrase is recommended.
          </p>
        </div>

        <label className="flex items-start gap-3 text-sm leading-relaxed text-body">
          <input
            type="checkbox"
            required
            disabled={isSubmitting}
            checked={adultConfirmed}
            onChange={(event) => setAdultConfirmed(event.target.checked)}
            className="mt-1 size-4 shrink-0 accent-primary"
          />
          I confirm that I am at least 18 years old.
        </label>

        {error && (
          <p role="alert" className="rounded-xl bg-danger-soft p-4 text-sm text-danger">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? (
            <>
              <LoaderCircle size={18} className="motion-safe:animate-spin" />
              Creating account...
            </>
          ) : (
            <>
              Create account
              <ArrowRight size={18} />
            </>
          )}
        </button>

        <p className="text-center text-xs leading-relaxed text-muted">
          Development preview. Use sample account information only.
        </p>
      </form>

      <div className="mt-8 border-t border-line pt-6 text-center text-sm text-muted">
        Already have an account?{' '}
        <span className="font-semibold text-primary">Sign in — coming soon</span>
      </div>
    </div>
  );
}
