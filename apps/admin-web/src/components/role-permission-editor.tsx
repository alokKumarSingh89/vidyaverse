'use client';

import { useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

import {
  CheckCircle2,
  ShieldCheck,
  Search,
} from 'lucide-react';

import type {
  EditablePermission,
  RolePermissionChange,
  RolePermissionResult,
} from '@/lib/auth/role-permission.types';

import {
  permissionDifference,
} from '@/lib/auth/role-permission.validation';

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

  const [selected, setSelected] = useState(
    () => [...grantedPermissions].sort(),
  );

  const [search, setSearch] = useState('');
  const [stage, setStage] = useState<Stage>('edit');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] =
    useState<RolePermissionResult | null>(null);

  const inFlight = useRef(false);
  const snapshot = useRef<RolePermissionChange | null>(null);

  const difference = permissionDifference(
    grantedPermissions,
    selected,
  );

  const changed =
    difference.added.length + difference.removed.length > 0;

  const groups = new Map<string, EditablePermission[]>();

  for (const permission of permissions) {
    const query = search.trim().toLowerCase();

    const matches = [
      permission.code,
      permission.name,
      permission.description ?? '',
    ].some((value) => value.toLowerCase().includes(query));

    if (!matches) continue;

    const group = permission.code.split('.')[0] ?? 'other';

    groups.set(group, [
      ...(groups.get(group) ?? []),
      permission,
    ]);
  }

  function toggle(code: string) {
    setSelected((previous) =>
      previous.includes(code)
        ? previous.filter((item) => item !== code)
        : [...previous, code].sort(),
    );
  }

  function reviewChanges() {
    snapshot.current = {
      roleCode,
      expectedPermissions: [...grantedPermissions].sort(),
      permissions: [...selected].sort(),
    };

    setError('');
    setStage('review');
  }

  function restart() {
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
      const response = await post(
        '/api/admin/role-permissions/challenge',
        {
          ...snapshot.current,
          password,
        },
      );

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
      setError(
        failure instanceof Error
          ? failure.message
          : 'Verification could not be started.',
      );
    } finally {
      setPassword('');
      setPending(false);
      inFlight.current = false;
    }
  }

  async function complete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (inFlight.current || !snapshot.current) return;

    if (Date.parse(expiresAt) <= Date.now()) {
      setError('Verification expired. Start a new verification.');
      return;
    }

    inFlight.current = true;
    setPending(true);
    setError('');

    try {
      const response = await post(
        '/api/admin/role-permissions/complete',
        {
          ...snapshot.current,
          challengeId,
          otp,
        },
      );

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
      setError(
        failure instanceof Error
          ? failure.message
          : 'The update could not be confirmed.',
      );
    } finally {
      setOtp('');
      setPending(false);
      inFlight.current = false;
    }
  }

  return (
    <section className="space-y-6">
      <header className="flex items-center gap-4">
        <ShieldCheck
          className="size-9 text-primary"
          aria-hidden="true"
        />

        <div>
          <h1 className="text-2xl font-semibold text-heading">
            Edit {roleName} permissions
          </h1>

          <p className="text-sm text-muted">
            {roleCode} · Role-based access control
          </p>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="admin-panel border-red-300 p-4 text-sm"
        >
          {error}
        </div>
      )}

      {stage === 'edit' && (
        <>
          <div className="grid grid-cols-3 gap-3">
            {[
              ['Granted', selected.length],
              ['Added', difference.added.length],
              ['Removed', difference.removed.length],
            ].map(([label, count]) => (
              <div key={label} className="admin-panel p-4">
                <p className="text-sm text-muted">{label}</p>
                <p className="text-2xl font-semibold text-heading">
                  {count}
                </p>
              </div>
            ))}
          </div>

          <label className="flex items-center gap-3">
            <Search className="size-5 text-muted" aria-hidden="true" />

            <input
              className="admin-input w-full"
              aria-label="Search permissions"
              placeholder="Search permissions..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>

          {groups.size === 0 && (
            <div className="admin-panel p-6 text-muted">
              No matching permissions.
            </div>
          )}

          {[...groups.entries()].map(([group, items]) => (
            <fieldset key={group} className="admin-panel p-5">
              <legend className="px-2 font-semibold capitalize text-heading">
                {group} permissions
              </legend>

              <div className="divide-y divide-line">
                {items.map((permission) => (
                  <label
                    key={permission.code}
                    className="flex cursor-pointer items-start gap-3 py-4"
                  >
                    <input
                      type="checkbox"
                      className="mt-1 size-4 accent-primary"
                      checked={selected.includes(permission.code)}
                      onChange={() => toggle(permission.code)}
                    />

                    <span className="min-w-0">
                      <span className="block font-medium text-heading">
                        {permission.name}
                      </span>

                      <span className="block break-all text-xs text-muted">
                        {permission.code}
                      </span>

                      {permission.description && (
                        <span className="mt-1 block text-sm text-muted">
                          {permission.description}
                        </span>
                      )}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}

          <div className="flex flex-wrap justify-end gap-3">
            <button
              type="button"
              className="admin-secondary-button"
              onClick={() => setSelected([...grantedPermissions])}
              disabled={!changed}
            >
              Reset changes
            </button>

            <button
              type="button"
              className="admin-button"
              disabled={!changed}
              onClick={reviewChanges}
            >
              Review changes
            </button>
          </div>
        </>
      )}

      {stage === 'review' && (
        <div className="admin-panel space-y-5 p-6">
          <h2 className="text-lg font-semibold text-heading">
            Review permission changes
          </h2>

          <div>
            <h3 className="font-medium text-heading">
              Permissions to grant
            </h3>

            {difference.added.length === 0 && (
              <p className="text-sm text-muted">None</p>
            )}

            {difference.added.map((code) => (
              <p key={code} className="break-all text-sm">
                + {code}
              </p>
            ))}
          </div>

          <div>
            <h3 className="font-medium text-heading">
              Permissions to revoke
            </h3>

            {difference.removed.length === 0 && (
              <p className="text-sm text-muted">None</p>
            )}

            {difference.removed.map((code) => (
              <p key={code} className="break-all text-sm">
                - {code}
              </p>
            ))}
          </div>

          <p className="text-sm text-muted">
            Affected users will have their sessions revoked
            and may need to sign in again.
          </p>

          <div className="flex flex-wrap justify-end gap-3">
            <button
              type="button"
              className="admin-secondary-button"
              onClick={restart}
            >
              Back
            </button>

            <button
              type="button"
              className="admin-button"
              onClick={() => setStage('password')}
            >
              Verify identity
            </button>
          </div>
        </div>
      )}

      {stage === 'password' && (
        <form
          onSubmit={createChallenge}
          className="admin-panel space-y-5 p-6"
        >
          <h2 className="text-lg font-semibold text-heading">
            Confirm your password
          </h2>

          <label className="block space-y-2">
            <span className="text-sm font-medium text-heading">
              Current password
            </span>

            <input
              type="password"
              autoComplete="current-password"
              className="admin-input w-full"
              required
              maxLength={1024}
              value={password}
              disabled={pending}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>

          <div className="flex flex-wrap justify-end gap-3">
            <button
              type="button"
              className="admin-secondary-button"
              disabled={pending}
              onClick={restart}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="admin-button"
              disabled={pending || !password}
            >
              {pending ? 'Verifying...' : 'Send verification code'}
            </button>
          </div>
        </form>
      )}

      {stage === 'otp' && (
        <form
          onSubmit={complete}
          className="admin-panel space-y-5 p-6"
        >
          <h2 className="text-lg font-semibold text-heading">
            Email verification
          </h2>

          <p className="text-sm text-muted">
            Enter the six-digit code sent to your registered email.
          </p>

          <label className="block space-y-2">
            <span className="text-sm font-medium text-heading">
              Verification code
            </span>

            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              className="admin-input w-full"
              maxLength={6}
              pattern="[0-9]{6}"
              required
              value={otp}
              disabled={pending}
              onChange={(event) =>
                setOtp(event.target.value.replace(/[^0-9]/g, ''))
              }
            />
          </label>

          <div className="flex flex-wrap justify-end gap-3">
            <button
              type="button"
              className="admin-secondary-button"
              disabled={pending}
              onClick={restart}
            >
              Start again
            </button>

            <button
              type="submit"
              className="admin-button"
              disabled={pending || otp.length !== 6}
            >
              {pending ? 'Saving...' : 'Verify and save permissions'}
            </button>
          </div>
        </form>
      )}

      {stage === 'success' && result && (
        <div
          role="status"
          className="admin-panel space-y-5 p-6"
        >
          <CheckCircle2
            className="size-10 text-primary"
            aria-hidden="true"
          />

          <h2 className="text-xl font-semibold text-heading">
            Permissions updated
          </h2>

          <p className="text-sm text-muted">
            {result.affectedUsers} affected users.
            {' '}
            {result.revokedSessions} sessions revoked.
          </p>

          <button
            type="button"
            className="admin-button"
            onClick={() => {
              router.push(
                \`/access-management/roles/\${roleCode}\`,
              );
              router.refresh();
            }}
          >
            Return to role details
          </button>
        </div>
      )}
    </section>
  );
}
