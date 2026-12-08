'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, ShieldCheck, LockKeyhole } from 'lucide-react';

import { USER_ROLES, type AdminUserRole, type UserRoleCode } from '@/lib/auth/admin-user.types';

import type { RoleOperation } from '@/lib/auth/step-up.validation';

import { RoleStepUpDialog } from './role-step-up-dialog';

interface Props {
  userId: string;
  targetLabel: string;
  roles: readonly AdminUserRole[];
  canAssign: boolean;
  canRevoke: boolean;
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

  if (protectedAccount || (!canAssign && !canRevoke)) {
    return null;
  }

  function openVerification(roleCode: UserRoleCode, action: RoleOperation['operation']) {
    if (roleCode === 'SUPER_ADMIN') return;

    if (action === 'ASSIGN_ROLE' && !canAssign) return;
    if (action === 'REVOKE_ROLE' && !canRevoke) return;

    setMessage('');

    setOperation({
      targetUserId: userId,
      roleCode,
      operation: action,
    });
  }

  return (
    <div className="mt-6 space-y-5 border-t border-line pt-5">
      <div className="flex items-center gap-2">
        <LockKeyhole size={16} className="text-primary" />

        <h3 className="text-sm font-semibold text-heading">Manage access</h3>
      </div>

      {canAssign && availableRoles.length > 0 && (
        <div className="space-y-3">
          <label htmlFor="assign-user-role" className="block text-xs font-medium text-muted">
            Assign a new role
          </label>

          <select
            id="assign-user-role"
            value={selectedRole}
            onChange={(event) => {
              const value = availableRoles.find((role) => role === event.target.value);

              setSelectedRole(value ?? '');
            }}
            className="admin-input w-full"
          >
            <option value="">Select a role</option>

            {availableRoles.map((role) => (
              <option key={role} value={role}>
                {role.replaceAll('_', ' ')}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={!selectedRole || !availableRoles.includes(selectedRole) || operation !== null}
            onClick={() => {
              if (selectedRole && availableRoles.includes(selectedRole)) {
                openVerification(selectedRole, 'ASSIGN_ROLE');
              }
            }}
            className="admin-button flex w-full items-center justify-center gap-2 disabled:opacity-50"
          >
            <Plus size={16} />
            Assign role
          </button>
        </div>
      )}

      {canRevoke && roles.length > 0 && (
        <div className="space-y-3">
          <h4 className="text-xs font-medium text-muted">Revoke existing access</h4>

          {roles
            .filter((role) => role.code !== 'SUPER_ADMIN')
            .map((role) => (
              <div
                key={role.code}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-3"
              >
                <span className="text-sm font-medium text-heading">{role.name}</span>

                <button
                  type="button"
                  disabled={operation !== null}
                  aria-label={`Revoke ${role.name}`}
                  onClick={() => openVerification(role.code, 'REVOKE_ROLE')}
                  className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                >
                  Revoke
                </button>
              </div>
            ))}
        </div>
      )}

      {message && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl bg-success-soft p-3 text-sm text-success"
        >
          <ShieldCheck size={18} className="shrink-0" />

          <span>{message}</span>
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
