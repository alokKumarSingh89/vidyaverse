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

    if (!dialog || !open) return;

    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const previousOverflow = document.body.style.overflow;

    if (!dialog.open) {
      dialog.showModal();
    }

    document.body.style.overflow = 'hidden';

    return () => {
      if (dialog.open) {
        dialog.close();
      }

      document.body.style.overflow = previousOverflow;

      if (previousFocus?.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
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
      <div className="vv-dialog-inner">
        <div className="vv-dialog-handle" aria-hidden="true" />

        <header className="vv-dialog-header">
          <div className="min-w-0">
            <h2 id={titleId} className="text-xl font-semibold leading-tight text-heading">
              {title}
            </h2>

            {description && (
              <p id={descriptionId} className="mt-2 text-xs leading-relaxed text-muted">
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

        <div className="vv-dialog-body">{children}</div>
      </div>
    </dialog>
  );
}
