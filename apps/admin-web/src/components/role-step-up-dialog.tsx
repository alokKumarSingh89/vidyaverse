'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';

import type { RoleOperation } from '@/lib/auth/step-up.validation';
import { isUuid } from '@/lib/auth/step-up.validation';
import { isRecord } from '@/lib/auth/validation';

import { AdminDialog } from './admin-dialog';
import { AdminPasswordField } from './admin-password-field';
import { OtpInput } from './otp-input';
import { SecurityVerificationProgress } from './security-verification-progress';

interface Props {
  operation: RoleOperation;
  targetLabel: string;
  onClose: () => void;
  onSuccess: () => void;
}

interface Challenge {
  challengeId: string;
  expiresAt: string;
}

async function submit(endpoint: string, body: unknown): Promise<unknown> {
  const response = await fetch(endpoint, {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  const result: unknown = await response.json();

  if (!response.ok) {
    throw new Error(
      isRecord(result) && typeof result.message === 'string'
        ? result.message
        : 'Verification failed.',
    );
  }

  return result;
}

export function RoleStepUpDialog({ operation, targetLabel, onClose, onSuccess }: Props) {
  const busy = useRef(false);

  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [challenge, setChallenge] = useState<Challenge | null>(null);

  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(() => Date.now());

  const assigning = operation.operation === 'ASSIGN_ROLE';
  const action = assigning ? 'Assign' : 'Revoke';

  const expired = challenge !== null && Date.parse(challenge.expiresAt) <= now;

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  function closeVerification() {
    if (busy.current) return;

    setPassword('');
    setOtp('');
    setChallenge(null);
    setError('');

    onClose();
  }

  function restartVerification() {
    if (busy.current) return;

    setPassword('');
    setOtp('');
    setChallenge(null);
    setError('');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (busy.current) return;

    if (challenge) {
      if (!/^[0-9]{6}$/.test(otp)) return;

      if (Date.parse(challenge.expiresAt) <= Date.now()) {
        setError('Verification expired. Start verification again.');
        return;
      }
    } else if (!password) {
      return;
    }

    busy.current = true;
    setPending(true);
    setError('');

    try {
      if (!challenge) {
        const result = await submit('/api/admin/step-up/challenge', {
          ...operation,
          password,
        });

        if (
          !isRecord(result) ||
          !isUuid(result.challengeId) ||
          typeof result.expiresAt !== 'string' ||
          !Number.isFinite(Date.parse(result.expiresAt))
        ) {
          throw new Error('Invalid verification response.');
        }

        setChallenge({
          challengeId: result.challengeId,
          expiresAt: result.expiresAt,
        });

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

  const countdown = Math.floor(remaining / 60) + ':' + String(remaining % 60).padStart(2, '0');

  return (
    <AdminDialog
      open
      title={challenge ? 'Verify your email' : 'Confirm your identity'}
      description="Additional verification is required to change user access."
      pending={pending}
      onClose={closeVerification}
    >
      <SecurityVerificationProgress step={challenge ? 2 : 1} />

      <div className="mb-5 space-y-2 rounded-lg border border-line bg-surface-muted p-3">
        <div>
          <p className="text-xs text-muted">Target account</p>

          <p className="mt-1 break-all text-sm font-medium text-heading">{targetLabel}</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-muted">{action} role</span>

          <span className="rounded-md bg-primary-soft px-2 py-1 text-xs font-semibold text-primary">
            {operation.roleCode.replaceAll('_', ' ')}
          </span>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        {!challenge ? (
          <div key="password" className="vv-fade-in">
            <AdminPasswordField value={password} onChange={setPassword} disabled={pending} />
          </div>
        ) : (
          <div key="otp" className="vv-fade-in space-y-4">
            <p className="text-sm leading-relaxed text-muted">
              Enter the six-digit code sent to your registered email.
            </p>

            <OtpInput
              value={otp}
              onChange={setOtp}
              disabled={pending || expired}
              invalid={Boolean(error) || expired}
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className={expired ? 'text-xs text-danger' : 'text-xs text-muted'}>
                {expired ? 'Verification code expired.' : 'Code expires in ' + countdown}
              </p>

              <button
                type="button"
                disabled={pending}
                onClick={restartVerification}
                className="min-h-9 text-xs font-semibold text-primary"
              >
                Start verification again
              </button>
            </div>
          </div>
        )}

        {error && (
          <div role="alert" className="vv-alert vv-alert-danger mt-4">
            {error}
          </div>
        )}

        <div className="vv-dialog-actions">
          <button
            type="button"
            disabled={pending}
            onClick={closeVerification}
            className="vv-button-secondary"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={pending || expired || (challenge ? otp.length !== 6 : !password)}
            className="vv-button"
          >
            {pending
              ? 'Verifying...'
              : challenge
                ? 'Verify and ' + action.toLowerCase() + ' role'
                : 'Send verification code'}
          </button>
        </div>
      </form>
    </AdminDialog>
  );
}
