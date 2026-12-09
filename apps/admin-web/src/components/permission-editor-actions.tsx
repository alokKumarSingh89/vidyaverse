'use client';

import { useCallback } from 'react';
import { createPortal } from 'react-dom';

import { ArrowRight, RotateCcw, ShieldCheck } from 'lucide-react';

interface Props {
  readonly changeCount: number;
  readonly disabled?: boolean;
  readonly onReset: () => void;
  readonly onReview: () => void;
}

export function PermissionEditorActions({
  changeCount,
  disabled = false,
  onReset,
  onReview,
}: Props) {
  const animatePanel = useCallback((element: HTMLElement | null) => {
    if (!element || typeof element.animate !== 'function') {
      return;
    }

    if (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    element.animate(
      [
        {
          opacity: 0,
          transform: 'translateX(-16px) translateY(12px)',
        },
        {
          opacity: 1,
          transform: 'translateX(0) translateY(0)',
        },
      ],
      {
        duration: 220,
        easing: 'cubic-bezier(0.2, 0.65, 0.3, 1)',
      },
    );
  }, []);

  if (changeCount === 0 || disabled || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <section
      ref={animatePanel}
      aria-label="Permission change actions"
      className={[
        'fixed bottom-[max(16px,env(safe-area-inset-bottom))]',
        'left-4 z-40',
        'w-[360px] max-w-[calc(100%-32px)] min-w-0',
        'rounded-2xl border border-line bg-surface p-4',
        'shadow-[0_8px_32px_rgba(15,23,42,0.16)]',
        'lg:left-[calc(var(--vv-sidebar-width,224px)+24px)]',
        'lg:[body:has(.admin-workspace[data-collapsed=true])_&]:left-[calc(var(--vv-sidebar-collapsed-width,72px)+24px)]',
      ].join(' ')}
    >
      <div>
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary"
          >
            <ShieldCheck size={21} />
          </span>

          <div className="min-w-0 flex-1">
            <p role="status" className="text-sm font-semibold text-heading">
              {changeCount} unsaved {changeCount === 1 ? 'change' : 'changes'}
            </p>

            <p className="mt-1 text-xs leading-relaxed text-muted">
              Security verification required
            </p>
          </div>
        </div>

        <div aria-hidden="true" className="my-4 h-px bg-line" />

        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            className="vv-button-secondary min-h-11 shrink-0 px-3"
            onClick={onReset}
          >
            <RotateCcw size={15} aria-hidden="true" />
            Reset
          </button>

          <button
            type="button"
            className="vv-button min-h-11 min-w-0 flex-1 px-3"
            onClick={onReview}
          >
            <span>Review changes</span>

            <ArrowRight size={16} className="shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>,
    document.body,
  );
}
