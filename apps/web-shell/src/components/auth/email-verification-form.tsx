'use client';

import {
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  LoaderCircle,
  MailCheck,
  ShieldCheck,
} from 'lucide-react';

import Link from 'next/link';

import { useEffect, useRef, useState } from 'react';

type VerificationStatus = 'loading' | 'ready' | 'verifying' | 'verified' | 'invalid' | 'error';

export function EmailVerificationForm() {
  const [status, setStatus] = useState<VerificationStatus>('loading');

  const [message, setMessage] = useState('');

  const tokenRef = useRef('');

  const submittingRef = useRef(false);

  useEffect(() => {
    const fragment = window.location.hash.slice(1);

    const params = new URLSearchParams(fragment);

    const token = params.get('token') ?? tokenRef.current;

    // Remove the token from the visible URL.
    window.history.replaceState(
      window.history.state,

      '',

      window.location.pathname + window.location.search,
    );

    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
      setStatus('invalid');

      return;
    }

    tokenRef.current = token;

    setStatus('ready');
  }, []);

  async function verify() {
    if (submittingRef.current || !tokenRef.current) {
      return;
    }

    submittingRef.current = true;

    setStatus('verifying');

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
            token: tokenRef.current,
          }),

          signal: AbortSignal.timeout(15000),
        },
      );

      if (response.status === 200) {
        tokenRef.current = '';

        setStatus('verified');

        return;
      }

      if (response.status === 400) {
        tokenRef.current = '';

        setStatus('invalid');

        return;
      }

      setMessage(
        response.status === 429
          ? 'Too many requests. Please try again later.'
          : 'Unable to confirm verification. Please try again.',
      );

      setStatus('error');
    } catch {
      setMessage('Unable to confirm verification. Please try again.');

      setStatus('error');
    } finally {
      submittingRef.current = false;
    }
  }

  const buttonClass =
    'mt-8 inline-flex w-full items-center ' +
    'justify-center gap-2 rounded-xl ' +
    'bg-primary px-5 py-3.5 text-sm ' +
    'font-semibold text-white ' +
    'hover:bg-primary-hover ' +
    'disabled:cursor-not-allowed ' +
    'disabled:opacity-60';

  if (status === 'loading') {
    return (
      <section role="status" className="py-12 text-center">
        <LoaderCircle size={36} className="mx-auto text-primary motion-safe:animate-spin" />

        <p className="mt-4 text-sm text-muted">Preparing email verification...</p>
      </section>
    );
  }

  if (status === 'verified') {
    return (
      <section aria-live="polite" className="text-center">
        <div className="mx-auto flex size-20 items-center justify-center rounded-full bg-success-soft text-success">
          <ShieldCheck size={40} />
        </div>

        <p className="mt-8 text-xs font-semibold tracking-widest text-success uppercase">
          Account activated
        </p>

        <h1 className="mt-3 text-3xl font-bold tracking-tight text-heading">Email verified</h1>

        <p className="mt-4 leading-relaxed text-muted">
          Your VidyaVerse account is now active. You are one step closer to a new learning
          experience.
        </p>

        <div className="mt-6 flex items-center justify-center gap-2 rounded-xl bg-success-soft p-4 text-sm font-medium text-success">
          <CheckCircle2 size={18} />
          Email verification completed
        </div>

        <Link href="/" className={buttonClass}>
          Return to home
          <ArrowRight size={18} />
        </Link>

        <p className="mt-4 text-xs text-muted">
          Sign in will be available in the next development milestone.
        </p>
      </section>
    );
  }

  if (status === 'invalid') {
    return (
      <section aria-live="polite" className="text-center">
        <div className="mx-auto flex size-20 items-center justify-center rounded-full bg-danger-soft text-danger">
          <CircleAlert size={40} />
        </div>

        <h1 className="mt-6 text-3xl font-bold tracking-tight text-heading">
          Verification link unavailable
        </h1>

        <p className="mt-4 leading-relaxed text-muted">
          This link is invalid, expired or has already been used.
        </p>

        <p className="mt-3 text-sm text-muted">
          If you previously verified your email, your account may already be active. Resending
          verification links will be available in the next development step.
        </p>

        <Link href="/" className={buttonClass}>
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
    <section className="text-center">
      <div className="mx-auto flex size-20 items-center justify-center rounded-full bg-primary-soft text-primary">
        <MailCheck size={40} />
      </div>

      <p className="mt-8 text-xs font-semibold tracking-widest text-primary uppercase">
        One more step
      </p>

      <h1 className="mt-3 text-3xl font-bold tracking-tight text-heading">Verify your email</h1>

      <p className="mt-4 leading-relaxed text-muted">
        Confirm your email address to activate your VidyaVerse account and begin your learning
        journey.
      </p>

      {message && (
        <p role="alert" className="mt-6 rounded-xl bg-danger-soft p-4 text-sm text-danger">
          {message}
        </p>
      )}

      <button
        type="button"
        disabled={status === 'verifying'}
        onClick={verify}
        className={buttonClass}
      >
        {status === 'verifying' ? (
          <>
            <LoaderCircle size={18} className="motion-safe:animate-spin" />
            Verifying...
          </>
        ) : (
          <>
            Verify email address
            <ArrowRight size={18} />
          </>
        )}
      </button>

      <p className="mt-5 text-xs leading-relaxed text-muted">
        This verification link can only be used once.
      </p>
    </section>
  );
}
