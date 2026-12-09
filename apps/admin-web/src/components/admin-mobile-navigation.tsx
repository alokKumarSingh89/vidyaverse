'use client';

import { useEffect, useId, useRef, useState } from 'react';

import { Menu, X } from 'lucide-react';

import { AdminBrand } from './admin-brand';
import { AdminNavigation } from './admin-navigation';

interface AdminMobileNavigationProps {
  readonly permissions: readonly string[];
}

export function AdminMobileNavigation({ permissions }: AdminMobileNavigationProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);

  const dialogId = useId();

  const [open, setOpen] = useState(false);

  function openDrawer() {
    const dialog = dialogRef.current;

    if (dialog && !dialog.open) {
      dialog.showModal();
      setOpen(true);
    }
  }

  function closeDrawer() {
    const dialog = dialogRef.current;

    if (dialog?.open) {
      dialog.close();
    }
  }

  function handleClose() {
    setOpen(false);

    if (!window.matchMedia('(min-width: 1024px)').matches) {
      triggerRef.current?.focus();
    }
  }

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)');

    function handleResize() {
      if (desktop.matches && dialogRef.current?.open) {
        dialogRef.current.close();
      }
    }

    desktop.addEventListener('change', handleResize);

    return () => {
      desktop.removeEventListener('change', handleResize);
    };
  }, []);

  useEffect(() => {
    if (!open) {
      return;
    }

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  return (
    <div className="admin-mobile-only shrink-0">
      <button
        ref={triggerRef}
        type="button"
        aria-label="Open navigation"
        aria-expanded={open}
        aria-controls={dialogId}
        aria-haspopup="dialog"
        className="vv-icon-button"
        onClick={openDrawer}
      >
        <Menu size={22} aria-hidden="true" />
      </button>

      <dialog
        ref={dialogRef}
        id={dialogId}
        aria-label="Mobile administration navigation"
        className="admin-mobile-drawer"
        onClose={handleClose}
        onClick={(event) => {
          if (event.target !== event.currentTarget) {
            return;
          }

          const bounds = event.currentTarget.getBoundingClientRect();

          const outside =
            event.clientX < bounds.left ||
            event.clientX > bounds.right ||
            event.clientY < bounds.top ||
            event.clientY > bounds.bottom;

          if (outside) {
            closeDrawer();
          }
        }}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line p-4">
          <AdminBrand />

          <button
            type="button"
            aria-label="Close navigation"
            className="vv-icon-button"
            onClick={closeDrawer}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="admin-sidebar-scroll p-3">
          <AdminNavigation permissions={permissions} onNavigate={closeDrawer} />
        </div>
      </dialog>
    </div>
  );
}
