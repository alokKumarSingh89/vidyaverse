'use client';

import { useEffect, useId, useRef, useState, type FormEvent } from 'react';

import { ShieldCheck, Mail, LockKeyhole, X } from 'lucide-react';

import type { RoleOperation } from '@/lib/auth/step-up.validation';

interface Props {
  operation: RoleOperation;
  targetLabel: string;
  onClose: () => void;
  onSuccess: () => void;
}

async function submit(endpoint: string, body: unknown) {
  const response = await fetch(endpoint, {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(typeof result.message === 'string' ? result.message : 'Verification failed.');
  }

  return result;
}

export function RoleStepUpDialog({ operation, targetLabel, onClose, onSuccess }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const busy = useRef(false);
  const titleId = useId();

  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');

  const [challenge, setChallenge] = useState<{
    challengeId: string;
    expiresAt: string;
  } | null>(null);

  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const [now, setNow] = useState(() => Date.now());

  const assigning = operation.operation === 'ASSIGN_ROLE';

  const action = assigning ? 'Assign' : 'Revoke';

  const expired = challenge !== null && Date.parse(challenge.expiresAt) <= now;

  useEffect(() => {
    const element = dialog.current;

    element?.showModal();

    return () => element?.close();
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);

    return () => window.clearInterval(timer);
  }, []);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    if (busy.current || expired) return;

    busy.current = true;

    setPending(true);
    setError('');

    try {
      if (!challenge) {
        const result = await submit('/api/admin/step-up/challenge', {
          ...operation,
          password,
        });

        setChallenge(result);
        setNow(Date.now());
      } else {
        await submit('/api/admin/step-up/complete', {
          ...operation,
          challengeId: challenge.challengeId,
          otp,
        });

        onSuccess();
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Verification could not be completed.');
    } finally {
      setPassword('');
      setOtp('');
      setPending(false);

      busy.current = false;
    }
  }

  const remaining = challenge
    ? Math.max(0, Math.ceil((Date.parse(challenge.expiresAt) - now) / 1000))
    : 0;

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();

        if (!busy.current) onClose();
      }}
      className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-line bg-surface p-0 text-heading shadow-2xl backdrop:bg-slate-950/50"
    >
      <form onSubmit={handleSubmit}>
        <div className="p-6 sm:p-7">
          <div className="flex items-start justify-between">
            <span className="rounded-xl bg-indigo-50 p-3 text-indigo-600">
              <ShieldCheck size={26} />
            </span>

            <button
              type="button"
              aria-label="Close verification"
              disabled={pending}
              onClick={onClose}
              className="rounded-lg p-2 text-muted hover:bg-surface-muted"
            >
              <X size={20} />
            </button>
          </div>

          <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-primary">
            Security verification · Step {challenge ? 2 : 1} of 2
          </p>

          <h2 id={titleId} className="mt-2 text-xl font-bold tracking-tight">
            {challenge ? 'Verify your email' : 'Confirm your identity'}
          </h2>

          <p className="mt-2 text-sm leading-6 text-muted">
            Additional verification is required to change user access.
          </p>

          <div className="my-5 space-y-3 rounded-xl border border-line bg-surface-muted p-4">
            <div>
              <p className="text-xs text-muted">Target account</p>

              <p className="mt-1 break-all text-sm font-semibold">{targetLabel}</p>
            </div>

            <div>
              <p className="text-xs text-muted">{action} role</p>

              <p className="mt-1 text-sm font-semibold">
                {operation.roleCode.replaceAll('_', ' ')}
              </p>
            </div>
          </div>

          {!challenge ? (
            <div className="space-y-3">
              <label htmlFor={`${titleId}-password`} className="block text-sm font-medium">
                Current administrator password
              </label>

              <input
                id={`${titleId}-password`}
                type="password"
                autoComplete="current-password"
                required
                maxLength={1024}
                disabled={pending}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="admin-input w-full"
                placeholder="Enter your password"
              />

              <div className="flex gap-2 text-xs leading-5 text-muted">
                <Mail size={16} className="mt-0.5 shrink-0" />

                <p>A verification code will be sent to your registered administrator email.</p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <label htmlFor={`${titleId}-otp`} className="block text-sm font-medium">
                Six-digit verification code
              </label>

              <input
                id={`${titleId}-otp`}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                required
                maxLength={6}
                disabled={pending || expired}
                value={otp}
                onChange={(event) => setOtp(event.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                className="admin-input w-full text-center font-mono text-2xl tracking-[0.35em]"
                placeholder="000000"
              />

              <p className="text-xs text-muted">
                {expired
                  ? 'Verification code expired.'
                  : `Code expires in ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`}
              </p>

              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setChallenge(null);
                  setOtp('');
                  setPassword('');
                  setError('');
                }}
                className="text-sm font-medium text-primary"
              >
                Start verification again
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}
        </div>

        <div className="space-y-3 border-t border-line p-6">
          <button
            type="submit"
            disabled={pending || expired || (challenge ? otp.length !== 6 : password.length === 0)}
            className="admin-button flex w-full items-center justify-center gap-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <LockKeyhole size={16} />

            {pending
              ? 'Verifying...'
              : challenge
                ? `Verify and ${action.toLowerCase()} role`
                : 'Send verification code'}
          </button>

          <button
            type="button"
            disabled={pending}
            onClick={onClose}
            className="admin-secondary-button w-full justify-center"
          >
            Cancel
          </button>
        </div>
      </form>
    </dialog>
  );
}
