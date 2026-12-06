'use client';

import { useRef, useState } from 'react';

import type { FormEvent } from 'react';

import Link from 'next/link';

import { ArrowRight, CircleAlert, LoaderCircle, Mail, MailCheck, ShieldCheck } from 'lucide-react';

type FormStatus = 'idle' | 'submitting' | 'success' | 'error';

export function RegistrationForm() {
  const [email, setEmail] = useState('');

  const [status, setStatus] = useState<FormStatus>('idle');

  const [message, setMessage] = useState('');

  const submitting = useRef(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submitting.current) {
      return;
    }

    submitting.current = true;

    setStatus('submitting');

    setMessage('');

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json',
        },

        body: JSON.stringify({
          email: email.trim().toLowerCase(),
        }),

        signal: AbortSignal.timeout(15_000),
      });

      if (response.status === 202) {
        setStatus('success');

        return;
      }

      setStatus('error');

      if (response.status === 400) {
        setMessage('Please enter a valid email address.');
      } else if (response.status === 429) {
        setMessage('Too many requests. Please try again later.');
      } else {
        setMessage('Registration is temporarily unavailable.');
      }
    } catch {
      setStatus('error');

      setMessage('Unable to connect. Please try again.');
    } finally {
      submitting.current = false;
    }
  }

  if (status === 'success') {
    return (
      <div className="mx-auto w-full max-w-md text-center">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-success-soft text-success">
          <MailCheck className="h-8 w-8" />
        </div>

        <h1 className="text-3xl font-semibold tracking-tight text-heading">Check your inbox</h1>

        <p role="status" className="mt-4 text-sm leading-7 text-muted">
          If a new account was created, a secure verification link will be sent to your email. Open
          the link to complete your account setup.
        </p>

        <Link
          href="/resend-verification"
          className="mt-8 inline-flex text-sm font-medium text-primary hover:text-primary-hover"
        >
          Request another verification email
        </Link>

        <button
          type="button"
          onClick={() => setStatus('idle')}
          className="mt-5 block w-full text-sm text-muted hover:text-heading"
        >
          Use a different email address
        </button>
      </div>
    );
  }

  const isSubmitting = status === 'submitting';

  return (
    <div className="mx-auto w-full max-w-md">
      <div className="mb-8 flex items-center gap-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-semibold text-white">
          1
        </span>

        <div className="h-px flex-1 bg-line" />

        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-muted text-sm text-muted">
          2
        </span>
      </div>

      <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
        <Mail className="h-7 w-7" />
      </div>

      <h1 className="text-3xl font-semibold tracking-tight text-heading">
        Start your learning journey
      </h1>

      <p className="mt-3 text-sm leading-6 text-muted">
        Create your VidyaVerse account using your email address.
      </p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5">
        <div className="space-y-2">
          <label htmlFor="register-email" className="text-sm font-medium text-heading">
            Email address
          </label>

          <input
            id="register-email"
            type="email"
            name="email"
            autoComplete="email"
            required
            maxLength={254}
            value={email}
            disabled={isSubmitting}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            className="h-12 w-full rounded-xl border border-line bg-surface px-4 text-sm text-heading outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
          />
        </div>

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
              Sending verification link...
            </>
          ) : (
            <>
              Continue with email
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </form>

      <div className="mt-6 flex items-start gap-3 rounded-xl bg-surface-muted p-4">
        <ShieldCheck className="h-5 w-5 shrink-0 text-success" />

        <p className="text-xs leading-5 text-muted">
          You will create your password after confirming ownership of your email address.
        </p>
      </div>

      <div className="mt-8 border-t border-line pt-6 text-center">
        <Link href="/resend-verification" className="text-sm font-medium text-primary">
          Already registered? Resend verification
        </Link>
      </div>
    </div>
  );
}
