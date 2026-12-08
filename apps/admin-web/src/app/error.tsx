'use client';

export default function ApplicationError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <section className="admin-panel w-full max-w-lg p-8">
        <h1 className="text-xl font-semibold text-heading">
          Administration temporarily unavailable
        </h1>

        <p className="mt-3 text-sm text-muted">Your request could not be completed securely.</p>

        <button type="button" className="admin-button mt-6" onClick={reset}>
          Try again
        </button>
      </section>
    </main>
  );
}
