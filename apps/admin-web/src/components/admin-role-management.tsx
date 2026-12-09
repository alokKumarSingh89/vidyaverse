'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, ShieldCheck, LockKeyhole } from 'lucide-react';

import { USER_ROLES, type AdminUserRole, type UserRoleCode } from '@/lib/auth/admin-user.types';

import type { RoleOperation } from '@/lib/auth/step-up.validation';

import { RoleStepUpDialog } from './role-step-up-dialog';

interface Props {
  readonly userId: string;
  readonly targetLabel: string;
  readonly roles: readonly AdminUserRole[];
  readonly canAssign: boolean;
  readonly canRevoke: boolean;
}

export function AdminRoleManagement({ userId, targetLabel, roles, canAssign, canRevoke }: Props) {
  const router = useRouter();

  const [selectedRole, setSelectedRole] = useState<UserRoleCode | ''>('');

  const [operation, setOperation] = useState<RoleOperation | null>(null);

  const [message, setMessage] = useState('');

  const protectedAccount = roles.some((role) => role.code === 'SUPER_ADMIN');

  const availableRoles = USER_ROLES.filter(
    (code) => code !== 'SUPER_ADMIN' && !roles.some((role) => role.code === code),
  );

  const revocableRoles = roles.filter((role) => role.code !== 'SUPER_ADMIN');

  if (protectedAccount || (!canAssign && !canRevoke)) {
    return null;
  }

  function openVerification(roleCode: UserRoleCode, action: RoleOperation['operation']) {
    if (protectedAccount || operation !== null) return;

    if (roleCode === 'SUPER_ADMIN') return;

    if (action === 'ASSIGN_ROLE' && (!canAssign || !availableRoles.includes(roleCode))) {
      return;
    }

    if (
      action === 'REVOKE_ROLE' &&
      (!canRevoke || !revocableRoles.some((role) => role.code === roleCode))
    ) {
      return;
    }

    setMessage('');

    setOperation({
      targetUserId: userId,
      roleCode,
      operation: action,
    });
  }

  return (
    <div className="mt-4 min-w-0 space-y-4 border-t border-line pt-4">
      <div className="flex items-center gap-2">
        <LockKeyhole size={16} aria-hidden="true" className="text-primary" />

        <h3 className="text-sm font-semibold text-heading">Manage access</h3>
      </div>

      {canAssign && availableRoles.length > 0 && (
        <div className="min-w-0">
          <label htmlFor="assign-user-role" className="mb-2 block text-xs font-medium text-muted">
            Assign a new role
          </label>

          <div className="flex min-w-0 flex-wrap items-end gap-2">
            <div className="w-full min-w-0 sm:w-auto sm:min-w-[160px] sm:flex-1">
              <select
                id="assign-user-role"
                value={selectedRole}
                disabled={operation !== null}
                onChange={(event) => {
                  const value = availableRoles.find((role) => role === event.target.value);

                  setSelectedRole(value ?? '');
                }}
                className="vv-select w-full"
              >
                <option value="">Select a role</option>

                {availableRoles.map((role) => (
                  <option key={role} value={role}>
                    {role.replaceAll('_', ' ')}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              disabled={
                !selectedRole || !availableRoles.includes(selectedRole) || operation !== null
              }
              onClick={() => {
                if (selectedRole) {
                  openVerification(selectedRole, 'ASSIGN_ROLE');
                }
              }}
              className="vv-button w-full shrink-0 sm:w-auto"
            >
              <Plus size={16} aria-hidden="true" />
              Assign role
            </button>
          </div>
        </div>
      )}

      {canRevoke && revocableRoles.length > 0 && (
        <div className="min-w-0 space-y-2">
          <h4 className="text-xs font-medium text-muted">Revoke existing access</h4>

          <div className="divide-y divide-line rounded-lg border border-line">
            {revocableRoles.map((role) => (
              <div
                key={role.code}
                className="flex min-w-0 items-center justify-between gap-3 px-3 py-2"
              >
                <span className="min-w-0 flex-1 text-sm font-medium wrap-anywhere text-heading">
                  {role.name}
                </span>

                <button
                  type="button"
                  disabled={operation !== null}
                  aria-label={'Revoke ' + role.name}
                  onClick={() => openVerification(role.code, 'REVOKE_ROLE')}
                  className="min-h-11 shrink-0 rounded-md border border-danger/20 px-3 py-2 text-xs font-semibold text-danger hover:bg-danger-soft disabled:opacity-50 sm:min-h-9"
                >
                  Revoke
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {message && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg bg-success-soft p-3 text-sm text-success"
        >
          <ShieldCheck size={17} aria-hidden="true" className="shrink-0" />

          <span className="min-w-0 wrap-anywhere">{message}</span>
        </div>
      )}

      {operation && (
        <RoleStepUpDialog
          operation={operation}
          targetLabel={targetLabel}
          onClose={() => setOperation(null)}
          onSuccess={() => {
            setOperation(null);
            setSelectedRole('');
            setMessage('Role operation completed successfully.');

            router.refresh();
          }}
        />
      )}
    </div>
  );
}
