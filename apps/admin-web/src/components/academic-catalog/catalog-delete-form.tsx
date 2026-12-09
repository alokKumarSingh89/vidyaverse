'use client';

import { useActionState, useState } from 'react';

import { Trash2 } from 'lucide-react';

import { AdminDialog } from '@/components/admin-dialog';

import type { CatalogFormAction } from '@/lib/auth/academic-catalog';

interface Props {
  readonly name: string;
  readonly action: CatalogFormAction;
  readonly blocked?: boolean;
}

function DeleteDialog({
  name,
  action,
  onClose,
}: Omit<Props, 'blocked'> & {
  readonly onClose: () => void;
}) {
  const [confirmed, setConfirmed] = useState(false);

  const [state, formAction, pending] = useActionState(action, {});

  return (
    <AdminDialog
      open
      title="Delete record?"
      description="This action permanently removes the record."
      pending={pending}
      onClose={onClose}
    >
      <form action={formAction} className="space-y-4">
        <p className="text-sm break-words">
          You are about to permanently delete <strong>{name}</strong>. This action cannot be undone.
        </p>

        {state.error && (
          <div role="alert" className="vv-alert vv-alert-danger">
            {state.error}
          </div>
        )}

        <label className="vv-choice items-start">
          <input
            type="checkbox"
            name="confirmed"
            value="yes"
            className="vv-checkbox mt-1 shrink-0"
            checked={confirmed}
            onChange={(event) => setConfirmed(event.target.checked)}
            disabled={pending}
          />

          <span className="text-sm">
            I understand that this record will be permanently deleted.
          </span>
        </label>

        <div className="vv-dialog-actions">
          <button
            type="button"
            className="vv-button-secondary"
            onClick={onClose}
            disabled={pending}
          >
            Cancel
          </button>

          <button type="submit" className="vv-button-danger" disabled={!confirmed || pending}>
            {pending ? 'Deleting...' : 'Delete permanently'}
          </button>
        </div>
      </form>
    </AdminDialog>
  );
}

export function CatalogDeleteForm({ name, action, blocked = false }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="vv-button-ghost text-danger"
        disabled={blocked}
        aria-label={`Delete ${name}`}
        title={blocked ? 'Referenced records cannot be deleted' : 'Delete record'}
        onClick={() => setOpen(true)}
      >
        <Trash2 size={16} aria-hidden="true" />
        Delete
      </button>

      {open && !blocked && (
        <DeleteDialog name={name} action={action} onClose={() => setOpen(false)} />
      )}
    </>
  );
}
