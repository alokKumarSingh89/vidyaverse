'use client';

import { AlertCircle } from 'lucide-react';

export default function WorkspaceError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section className="admin-panel p-8">
      <AlertCircle size={32} className="text-danger" />

      <h1 className="mt-4 text-xl font-semibold text-heading">Workspace temporarily unavailable</h1>

      <p className="mt-2 text-sm text-muted">
        We could not complete your request securely. Please try again.
      </p>

      <button type="button" onClick={reset} className="admin-button mt-6">
        Try again
      </button>
    </section>
  );
}
