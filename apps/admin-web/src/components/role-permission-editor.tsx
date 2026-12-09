'use client';

import { OtpInput } from './otp-input';
import { AdminDialog } from './admin-dialog';
import { AdminPasswordField } from './admin-password-field';
import { PermissionSelector } from './permission-selector';
import { SecurityVerificationProgress } from './security-verification-progress';

import { useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

import { CheckCircle2, ShieldCheck } from 'lucide-react';

import type {
  EditablePermission,
  RolePermissionChange,
  RolePermissionResult,
} from '@/lib/auth/role-permission.types';

import { permissionDifference } from '@/lib/auth/role-permission.validation';

import { isRecord } from '@/lib/auth/validation';
import { isUuid } from '@/lib/auth/step-up.validation';

interface Props {
  roleCode: string;
  roleName: string;
  permissions: readonly EditablePermission[];
  grantedPermissions: readonly string[];
}

type Stage = 'edit' | 'review' | 'password' | 'otp' | 'success';

async function post(path: string, body: unknown): Promise<unknown> {
  const response = await fetch(path, {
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
        : 'The request could not be confirmed.',
    );
  }

  return result;
}

export function RolePermissionEditor({
  roleCode,
  roleName,
  permissions,
  grantedPermissions,
}: Props) {
  const router = useRouter();

  const [selected, setSelected] = useState(() => [...grantedPermissions].sort());

  const [stage, setStage] = useState<Stage>('edit');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<RolePermissionResult | null>(null);

  const inFlight = useRef(false);
  const snapshot = useRef<RolePermissionChange | null>(null);

  const difference = permissionDifference(grantedPermissions, selected);

  const changed = difference.added.length + difference.removed.length > 0;

  function toggle(code: string) {
    if (stage !== 'edit' || inFlight.current) return;

    setSelected((previous) =>
      previous.includes(code)
        ? previous.filter((item) => item !== code)
        : [...previous, code].sort(),
    );
  }

  function reviewChanges() {
    if (!changed || stage !== 'edit' || inFlight.current) return;

    snapshot.current = {
      roleCode,
      expectedPermissions: [...grantedPermissions].sort(),
      permissions: [...selected].sort(),
    };

    setError('');
    setStage('review');
  }

  function restart() {
    if (inFlight.current) return;

    snapshot.current = null;
    setPassword('');
    setOtp('');
    setChallengeId('');
    setExpiresAt('');
    setError('');
    setStage('edit');
  }

  async function createChallenge(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (inFlight.current || !snapshot.current) return;

    inFlight.current = true;
    setPending(true);
    setError('');

    try {
      const response = await post('/api/admin/role-permissions/challenge', {
        ...snapshot.current,
        password,
      });

      if (
        !isRecord(response) ||
        !isUuid(response.challengeId) ||
        typeof response.expiresAt !== 'string' ||
        !Number.isFinite(Date.parse(response.expiresAt))
      ) {
        throw new Error('Invalid verification response.');
      }

      setChallengeId(response.challengeId);
      setExpiresAt(response.expiresAt);
      setStage('otp');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Verification could not be started.');
    } finally {
      setPassword('');
      setPending(false);
      inFlight.current = false;
    }
  }

  async function complete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (inFlight.current || !snapshot.current || !/^[0-9]{6}$/.test(otp)) return;

    // eslint-disable-next-line react-hooks/purity
    if (Date.parse(expiresAt) <= Date.now()) {
      setError('Verification expired. Start a new verification.');
      return;
    }

    inFlight.current = true;
    setPending(true);
    setError('');

    try {
      const response = await post('/api/admin/role-permissions/complete', {
        ...snapshot.current,
        challengeId,
        otp,
      });

      if (
        !isRecord(response) ||
        response.roleCode !== roleCode ||
        typeof response.changed !== 'boolean' ||
        typeof response.affectedUsers !== 'number' ||
        typeof response.revokedSessions !== 'number'
      ) {
        throw new Error('The update could not be confirmed.');
      }

      setResult({
        roleCode,
        changed: response.changed,
        permissions: snapshot.current.permissions,
        added: difference.added,
        removed: difference.removed,
        affectedUsers: response.affectedUsers,
        revokedSessions: response.revokedSessions,
      });

      setStage('success');
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The update could not be confirmed.');
    } finally {
      setOtp('');
      setPending(false);
      inFlight.current = false;
    }
  }

  const changeCount = difference.added.length + difference.removed.length;

  const dialogTitle =
    stage === 'review'
      ? 'Review permission changes'
      : stage === 'password'
        ? 'Confirm your identity'
        : stage === 'otp'
          ? 'Email verification'
          : 'Permissions updated';

  function returnToRole() {
    router.push('/access-management/roles/' + roleCode);
    router.refresh();
  }

  return (
    <section className="admin-permission-editor mx-auto w-full min-w-0 max-w-[1040px] space-y-5 pb-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
            <ShieldCheck size={22} aria-hidden="true" />
          </span>

          <div className="min-w-0">
            <h1 className="text-xl font-semibold text-heading sm:text-2xl">
              Edit {roleName} permissions
            </h1>

            <p className="mt-1 text-sm text-muted">{roleCode} &middot; Role-based access control</p>
          </div>
        </div>

        <button
          type="button"
          className="vv-button-secondary"
          disabled={stage !== 'edit'}
          onClick={returnToRole}
        >
          Cancel
        </button>
      </header>

      <div className="grid min-w-0 grid-cols-3 gap-2 sm:gap-3">
        {[
          {
            label: 'Granted',
            count: selected.length,
            color: 'text-heading',
          },
          {
            label: 'Added',
            count: difference.added.length,
            color: 'text-success',
          },
          {
            label: 'Removed',
            count: difference.removed.length,
            color: 'text-danger',
          },
        ].map((item) => (
          <div key={item.label} className="vv-panel min-w-0 p-2.5 sm:p-4">
            <p className="text-xs text-muted sm:text-sm">{item.label}</p>

            <p className={['mt-1 text-xl font-semibold tabular-nums', item.color].join(' ')}>
              {item.count}
            </p>
          </div>
        ))}
      </div>

      <PermissionSelector
        permissions={permissions}
        selected={selected}
        original={grantedPermissions}
        onToggle={toggle}
        disabled={stage !== 'edit'}
      />

      <div className="admin-permission-actions flex min-w-0 flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="min-w-0">
          <p role="status" className="text-sm font-semibold text-heading">
            {changeCount} unsaved changes
          </p>

          <p className="mt-1 text-xs text-muted">
            {changed
              ? 'Security verification is required to save.'
              : 'Select permissions to make changes.'}
          </p>
        </div>

        <div className="grid w-full min-w-0 grid-cols-1 gap-2 min-[360px]:grid-cols-2 xl:flex xl:w-auto xl:shrink-0 xl:justify-end">
          <button
            type="button"
            className="vv-button-secondary"
            disabled={!changed || stage !== 'edit'}
            onClick={() => setSelected([...grantedPermissions].sort())}
          >
            Reset changes
          </button>

          <button
            type="button"
            className="vv-button"
            disabled={!changed || stage !== 'edit'}
            onClick={reviewChanges}
          >
            Review changes
          </button>
        </div>
      </div>

      <AdminDialog
        open={stage !== 'edit'}
        title={dialogTitle}
        pending={pending}
        description={
          stage === 'password'
            ? 'Step 1 of 2 - Password verification'
            : stage === 'otp'
              ? 'Step 2 of 2 - Email verification'
              : undefined
        }
        onClose={stage === 'success' ? returnToRole : restart}
      >
        {error && (
          <div role="alert" className="vv-alert vv-alert-danger mb-4">
            {error}
          </div>
        )}

        {stage === 'review' && (
          <div className="vv-fade-in space-y-4">
            {[
              {
                title: 'Permissions to grant',
                items: difference.added,
                color: 'text-success',
              },
              {
                title: 'Permissions to revoke',
                items: difference.removed,
                color: 'text-danger',
              },
            ].map((group) => (
              <div key={group.title} className="rounded-lg border border-line p-3">
                <h3 className={['text-sm font-semibold', group.color].join(' ')}>
                  {group.title} ({group.items.length})
                </h3>

                {group.items.length === 0 ? (
                  <p className="mt-2 text-xs text-muted">No changes</p>
                ) : (
                  <ul className="mt-2 max-h-36 space-y-2 overflow-y-auto">
                    {group.items.map((code) => (
                      <li key={code} className="text-sm">
                        <span className="block font-medium text-heading">
                          {permissions.find((item) => item.code === code)?.name ?? code}
                        </span>

                        <span className="block break-all text-xs text-muted">{code}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}

            <p className="vv-alert vv-alert-warning">
              Affected users will have their sessions revoked and may need to sign in again.
            </p>

            <div className="vv-dialog-actions">
              <button type="button" className="vv-button-secondary" onClick={restart}>
                Back
              </button>

              <button type="button" className="vv-button" onClick={() => setStage('password')}>
                Verify identity
              </button>
            </div>
          </div>
        )}

        {stage === 'password' && (
          <form key="password" onSubmit={createChallenge} className="vv-fade-in">
            <SecurityVerificationProgress step={1} />
            <AdminPasswordField value={password} onChange={setPassword} disabled={pending} />

            <div className="vv-dialog-actions">
              <button
                type="button"
                className="vv-button-secondary"
                disabled={pending}
                onClick={restart}
              >
                Cancel
              </button>

              <button type="submit" className="vv-button" disabled={pending || !password}>
                {pending ? 'Verifying...' : 'Send verification code'}
              </button>
            </div>
          </form>
        )}

        {stage === 'otp' && (
          <form key="otp" onSubmit={complete} className="vv-fade-in space-y-4">
            <SecurityVerificationProgress step={2} />
            <p className="text-sm leading-relaxed text-muted">
              Enter the six-digit code sent to your registered email.
            </p>

            <OtpInput value={otp} onChange={setOtp} disabled={pending} invalid={Boolean(error)} />

            <p className="text-center text-xs text-muted">Never share your verification code.</p>

            <div className="vv-dialog-actions">
              <button
                type="button"
                className="vv-button-secondary"
                disabled={pending}
                onClick={restart}
              >
                Start again
              </button>

              <button
                type="submit"
                className="vv-button"
                disabled={pending || !/^[0-9]{6}$/.test(otp)}
              >
                {pending ? 'Saving...' : 'Verify and save permissions'}
              </button>
            </div>
          </form>
        )}

        {stage === 'success' && result && (
          <div className="vv-fade-in space-y-5">
            <div role="status" className="flex flex-col items-center gap-3 py-3 text-center">
              <span className="flex size-14 items-center justify-center rounded-full bg-success-soft text-success">
                <CheckCircle2 size={30} aria-hidden="true" />
              </span>

              <p className="text-sm text-muted">Permission changes have been confirmed.</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-surface-muted p-3">
                <p className="text-xs text-muted">Affected users</p>

                <p className="mt-1 text-xl font-semibold text-heading">{result.affectedUsers}</p>
              </div>

              <div className="rounded-lg bg-surface-muted p-3">
                <p className="text-xs text-muted">Revoked sessions</p>

                <p className="mt-1 text-xl font-semibold text-heading">{result.revokedSessions}</p>
              </div>
            </div>

            <button type="button" className="vv-button w-full" onClick={returnToRole}>
              Return to role details
            </button>
          </div>
        )}
      </AdminDialog>
    </section>
  );
}
