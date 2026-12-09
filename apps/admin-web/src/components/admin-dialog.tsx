'use client';

import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';

import { X } from 'lucide-react';

interface AdminDialogProps {
  readonly open: boolean;
  readonly title: string;
  readonly description?: string;
  readonly pending?: boolean;
  readonly children: ReactNode;
  readonly onClose: () => void;
}

export function AdminDialog({
  open,
  title,
  description,
  pending = false,
  children,
  onClose,
}: AdminDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="vv-dialog"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      aria-busy={pending}
      onCancel={(event) => {
        event.preventDefault();

        if (!pending) onClose();
      }}
    >
      <header className="mb-5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={titleId} className="vv-section-title">
            {title}
          </h2>

          {description && (
            <p id={descriptionId} className="vv-description mt-1">
              {description}
            </p>
          )}
        </div>

        <button
          type="button"
          aria-label="Close dialog"
          disabled={pending}
          className="vv-icon-button shrink-0 disabled:opacity-40"
          onClick={onClose}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </header>

      {children}
    </dialog>
  );
}
