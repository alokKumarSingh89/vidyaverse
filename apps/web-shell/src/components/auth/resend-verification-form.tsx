'use client';

import { useEffect, useRef, useState } from 'react';

import type { FormEvent } from 'react';

import Link from 'next/link';

import {
  ArrowLeft,
  CheckCircle2,
  CircleAlert,
  Clock3,
  LoaderCircle,
  Mail,
  MailCheck,
  Send,
  ShieldCheck,
} from 'lucide-react';

type FormStatus = 'idle' | 'submitting' | 'success' | 'limited' | 'error';

const DEFAULT_COOLDOWN_SECONDS = 60;

function formatCountdown(seconds: number): string {
  const minutes = Math.floor(seconds / 60);

  const remainingSeconds = seconds % 60;

  return [String(minutes).padStart(2, '0'), String(remainingSeconds).padStart(2, '0')].join(':');
}

function readRetryAfter(response: Response): number {
  const header = response.headers.get('Retry-After');

  const seconds = Number(header);

  return header !== null && Number.isSafeInteger(seconds) && seconds > 0 && seconds <= 3600
    ? seconds
    : DEFAULT_COOLDOWN_SECONDS;
}

export function ResendVerificationForm() {
  const [email, setEmail] = useState('');

  const [status, setStatus] = useState<FormStatus>('idle');

  const [message, setMessage] = useState('');

  const [remainingSeconds, setRemainingSeconds] = useState(0);

  const [cooldownUntil, setCooldownUntil] = useState<number | null>(null);

  const submittingRef = useRef(false);

  useEffect(() => {
    if (cooldownUntil === null) {
      return;
    }

    function updateCountdown() {
      const seconds = Math.max(
        0,

        Math.ceil((cooldownUntil! - Date.now()) / 1000),
      );

      setRemainingSeconds(seconds);
    }

    updateCountdown();

    const timer = window.setInterval(
      updateCountdown,

      250,
    );

    return () => {
      window.clearInterval(timer);
    };
  }, [cooldownUntil]);

  function startCooldown(seconds: number) {
    setRemainingSeconds(seconds);

    setCooldownUntil(Date.now() + seconds * 1000);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (submittingRef.current || remainingSeconds > 0) {
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || normalizedEmail.length > 254) {
      setStatus('error');

      setMessage('Please enter a valid email address.');

      return;
    }

    submittingRef.current = true;

    setStatus('submitting');

    setMessage('');

    try {
      const response = await fetch(
        '/api/auth/resend-verification',

        {
          method: 'POST',

          headers: {
            'Content-Type': 'application/json',
          },

          body: JSON.stringify({
            email: normalizedEmail,
          }),

          signal: AbortSignal.timeout(15_000),
        },
      );

      if (response.status === 202) {
        setStatus('success');

        setMessage(
          'If your account requires verification, a new email will be sent when eligible. Check your inbox and spam folder.',
        );

        startCooldown(DEFAULT_COOLDOWN_SECONDS);

        return;
      }

      if (response.status === 429) {
        setStatus('limited');

        setMessage('Too many requests. Please wait before trying again.');

        startCooldown(readRetryAfter(response));

        return;
      }

      if (response.status === 400) {
        setStatus('error');

        setMessage('Please enter a valid email address.');

        return;
      }

      setStatus('error');

      setMessage('Email verification is temporarily unavailable. Please try again.');
    } catch {
      setStatus('error');

      setMessage('Unable to connect. Please check your internet connection and try again.');
    } finally {
      submittingRef.current = false;
    }
  }

  const isSubmitting = status === 'submitting';

  const isCoolingDown = remainingSeconds > 0;

  const isSuccess = status === 'success';

  return (
    <div className="mx-auto w-full max-w-md">
      <div className="mb-8 text-center">
        <div
          className={[
            'mx-auto mb-6 flex h-16 w-16 items-center',
            'justify-center rounded-2xl',
            isSuccess ? 'bg-success-soft text-success' : 'bg-primary-soft text-primary',
          ].join(' ')}
        >
          {isSuccess ? (
            <MailCheck className="h-8 w-8" aria-hidden="true" />
          ) : (
            <Mail className="h-8 w-8" aria-hidden="true" />
          )}
        </div>

        <h1 className="text-3xl font-semibold tracking-tight text-heading">
          {isSuccess ? 'Check your inbox' : 'Verify your email'}
        </h1>

        <p className="mt-3 text-sm leading-6 text-muted">
          Didn&apos;t receive your verification link? Request another email to continue your
          learning journey.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-2">
          <label htmlFor="verification-email" className="block text-sm font-medium text-heading">
            Email address
          </label>

          <input
            id="verification-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            disabled={isSubmitting || isCoolingDown}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            className={[
              'h-12 w-full rounded-xl border border-line',
              'bg-surface px-4 text-sm text-heading',
              'outline-none transition',
              'placeholder:text-muted',
              'focus:border-primary focus:ring-4',
              'focus:ring-primary/10',
              'disabled:cursor-not-allowed',
              'disabled:bg-surface-muted',
            ].join(' ')}
          />
        </div>

        {message && (
          <div
            role={status === 'error' || status === 'limited' ? 'alert' : 'status'}
            className={[
              'flex items-start gap-3 rounded-xl',
              'border p-4 text-sm leading-6',
              status === 'success'
                ? 'border-success/20 bg-success-soft text-success'
                : status === 'limited'
                  ? 'border-warning/20 bg-warning-soft text-warning'
                  : 'border-danger/20 bg-danger-soft text-danger',
            ].join(' ')}
          >
            {status === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            ) : status === 'limited' ? (
              <Clock3 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            ) : (
              <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            )}

            <p>{message}</p>
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting || isCoolingDown}
          className={[
            'flex min-h-12 w-full items-center',
            'justify-center gap-2 rounded-xl',
            'bg-primary px-4 py-3 text-sm',
            'font-semibold text-white transition',
            'hover:bg-primary-hover',
            'disabled:cursor-not-allowed',
            'disabled:bg-surface-muted',
            'disabled:text-muted',
          ].join(' ')}
        >
          {isSubmitting ? (
            <>
              <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
              Processing request...
            </>
          ) : isCoolingDown ? (
            <>
              <Clock3 className="h-4 w-4" aria-hidden="true" />
              Resend available in {formatCountdown(remainingSeconds)}
            </>
          ) : (
            <>
              <Send className="h-4 w-4" aria-hidden="true" />
              Send verification email
            </>
          )}
        </button>
      </form>

      <div className="mt-6 flex items-center justify-center gap-2 text-xs text-muted">
        <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
        Your account information stays protected.
      </div>

      <div className="mt-8 border-t border-line pt-6 text-center">
        <Link
          href="/register"
          className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:text-primary-hover"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to registration
        </Link>
      </div>
    </div>
  );
}
