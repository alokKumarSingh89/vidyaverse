'use client';

import { useState } from 'react';
import { Copy, Check } from 'lucide-react';

export function CopyUserId({ userId }: { userId: string }) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'error'>('idle');

  async function copy() {
    try {
      await navigator.clipboard.writeText(userId);
      setStatus('copied');
    } catch {
      setStatus('error');
    }
  }

  return (
    <div>
      <div className="flex min-w-0 items-center gap-3 rounded-lg border border-line bg-surface-muted px-3 py-2">
        <code className="min-w-0 flex-1 break-all text-xs text-heading">{userId}</code>

        <button
          type="button"
          onClick={copy}
          aria-label="Copy user ID"
          className="flex size-9 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface hover:text-primary"
        >
          {status === 'copied' ? <Check size={16} className="text-success" /> : <Copy size={16} />}
        </button>
      </div>

      <span role="status" className="text-xs text-muted">
        {status === 'copied'
          ? 'User ID copied'
          : status === 'error'
            ? 'Unable to copy. Select the user ID manually.'
            : ''}
      </span>
    </div>
  );
}
